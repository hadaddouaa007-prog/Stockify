import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Supplier from "../models/Supplier.js";
import Order from "../models/Order.js";
import { httpError } from "../utils/httpError.js";

const MAX_HISTORY = 100;
const EDITABLE = ["name", "description", "categoryId", "supplierId", "price", "minStock", "tags"];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pick = (obj, keys) =>
  Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

async function assertRefs({ categoryId, supplierId }) {
  if (categoryId && !(await Category.exists({ _id: categoryId }))) throw httpError(400, "Category not found");
  if (supplierId && !(await Supplier.exists({ _id: supplierId }))) throw httpError(400, "Supplier not found");
}

// GET /api/products?page=1&limit=20&q=chair&categoryId=...&supplierId=...&lowStock=true&sortBy=price&order=asc
export async function getProducts(req, res) {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
  const { q, categoryId, supplierId, lowStock, sortBy, order } = req.query;

  const filter = {};
  if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };
  if (categoryId) filter.categoryId = categoryId;
  if (supplierId) filter.supplierId = supplierId;
  if (lowStock === "true") filter.$expr = { $lte: ["$quantity", "$minStock"] };

  const sortable = ["name", "price", "quantity", "createdAt"];
  const sortField = sortable.includes(sortBy) ? sortBy : "createdAt";
  const sort = { [sortField]: order === "asc" ? 1 : -1, _id: 1 };

  const [data, total] = await Promise.all([
    Product.find(filter)
      .select("-history")
      .populate("categoryId", "name")
      .populate("supplierId", "name")
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({ data, page, limit, total, totalPages: Math.ceil(total / limit) });
}

// GET /api/products/search?q=ergonomic chair&page=1&limit=20  (uses the text index)
export async function searchProducts(req, res) {
  const q = (req.query.q || "").trim();
  if (!q) throw httpError(400, "Query parameter 'q' is required");

  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
  const filter = { $text: { $search: q } };

  const [data, total] = await Promise.all([
    Product.find(filter, { score: { $meta: "textScore" }, history: 0 })
      .sort({ score: { $meta: "textScore" } })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({ data, page, limit, total, totalPages: Math.ceil(total / limit) });
}

// GET /api/products/:id
export async function getProduct(req, res) {
  const product = await Product.findById(req.params.id)
    .populate("categoryId", "name")
    .populate("supplierId", "name email");
  if (!product) throw httpError(404, "Product not found");
  res.json(product);
}

// POST /api/products
export async function createProduct(req, res) {
  const body = pick(req.body, EDITABLE);
  await assertRefs(body);

  const quantity = Number(req.body.quantity) || 0;
  if (!Number.isInteger(quantity) || quantity < 0) throw httpError(400, "Quantity must be a positive integer");

  const product = await Product.create({
    ...body,
    quantity,
    history: quantity > 0 ? [{ type: "entry", quantity, date: new Date(), reason: "Initial stock" }] : [],
  });
  res.status(201).json(product);
}

// PUT /api/products/:id  (quantity and history are NOT editable here)
export async function updateProduct(req, res) {
  const body = pick(req.body, EDITABLE);
  await assertRefs(body);

  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { $set: body },
    { new: true, runValidators: true }
  );
  if (!product) throw httpError(404, "Product not found");
  res.json(product);
}

// DELETE /api/products/:id
export async function deleteProduct(req, res) {
  const inPending = await Order.exists({ status: "pending", "products.productId": req.params.id });
  if (inPending) throw httpError(409, "Cannot delete: product is part of a pending order");

  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw httpError(404, "Product not found");
  res.json({ message: "Product deleted" });
}

// POST /api/products/:id/movements   body: { type: "entry"|"exit", quantity, reason }
export async function addMovement(req, res) {
  const { type, reason } = req.body;
  const qty = Number(req.body.quantity);

  if (!["entry", "exit"].includes(type)) throw httpError(400, "Type must be 'entry' or 'exit'");
  if (!Number.isInteger(qty) || qty < 1) throw httpError(400, "Quantity must be an integer >= 1");

  const filter = { _id: req.params.id };
  if (type === "exit") filter.quantity = { $gte: qty }; // prevents negative stock

  const product = await Product.findOneAndUpdate(
    filter,
    {
      $inc: { quantity: type === "entry" ? qty : -qty },
      $push: {
        history: {
          $each: [{ type, quantity: qty, date: new Date(), reason: reason || "Manual adjustment" }],
          $slice: -MAX_HISTORY,
        },
      },
    },
    { new: true }
  );

  if (!product) {
    if (!(await Product.exists({ _id: req.params.id }))) throw httpError(404, "Product not found");
    throw httpError(400, "Insufficient stock for this exit");
  }
  res.status(201).json(product);
}