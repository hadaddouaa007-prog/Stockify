import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Supplier from "../models/Supplier.js";
import { httpError } from "../utils/httpError.js";

const MAX_HISTORY = 100;
const round2 = (n) => Math.round(n * 100) / 100;

// GET /api/orders?page=1&limit=20&status=pending&supplierId=...
export async function getOrders(req, res) {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
  const { status, supplierId } = req.query;

  const filter = {};
  if (status) filter.status = status;
  if (supplierId) filter.supplierId = supplierId;

  const [data, total] = await Promise.all([
    Order.find(filter)
      .populate("supplierId", "name")
      .populate("products.productId", "name")
      .sort({ orderDate: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  res.json({ data, page, limit, total, totalPages: Math.ceil(total / limit) });
}

// GET /api/orders/:id
export async function getOrder(req, res) {
  const order = await Order.findById(req.params.id)
    .populate("supplierId", "name email")
    .populate("products.productId", "name price");
  if (!order) throw httpError(404, "Order not found");
  res.json(order);
}

// POST /api/orders   body: { supplierId, products: [{ productId, quantity, unitPrice? }] }
export async function createOrder(req, res) {
  const { supplierId, products } = req.body;

  if (!supplierId) throw httpError(400, "supplierId is required");
  if (!Array.isArray(products) || products.length === 0) {
    throw httpError(400, "An order must contain at least one product");
  }
  if (!(await Supplier.exists({ _id: supplierId }))) throw httpError(400, "Supplier not found");

  const ids = products.map((p) => String(p.productId));
  if (new Set(ids).size !== ids.length) throw httpError(400, "Duplicate products in order");

  const dbProducts = await Product.find({ _id: { $in: ids } }).select("supplierId price").lean();
  if (dbProducts.length !== ids.length) throw httpError(400, "One or more products not found");

  const byId = new Map(dbProducts.map((p) => [p._id.toString(), p]));
  const items = products.map((p) => {
    const dbProduct = byId.get(String(p.productId));
    if (dbProduct.supplierId.toString() !== String(supplierId)) {
      throw httpError(400, "All products must belong to the selected supplier");
    }
    const quantity = Number(p.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) throw httpError(400, "Item quantity must be an integer >= 1");

    const unitPrice = p.unitPrice !== undefined ? Number(p.unitPrice) : round2(dbProduct.price * 0.7);
    if (Number.isNaN(unitPrice) || unitPrice < 0) throw httpError(400, "Invalid unit price");

    return { productId: dbProduct._id, quantity, unitPrice };
  });

  const totalAmount = round2(items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0));
  const order = await Order.create({ supplierId, products: items, totalAmount, status: "pending" });
  res.status(201).json(order);
}

// PUT /api/orders/:id   body: { status: "received" | "cancelled" }
export async function updateOrder(req, res) {
  const { status } = req.body;
  if (!["received", "cancelled"].includes(status)) {
    throw httpError(400, "Status must be 'received' or 'cancelled'");
  }

  // Atomic transition: only a pending order can change. A second call finds nothing.
  const update = { status };
  if (status === "received") update.receivedAt = new Date();

  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, status: "pending" },
    { $set: update },
    { new: true }
  );

  if (!order) {
    const existing = await Order.findById(req.params.id).select("status");
    if (!existing) throw httpError(404, "Order not found");
    throw httpError(409, `Order is already ${existing.status}`);
  }

  if (status === "received") {
    const ops = order.products.map((item) => ({
      updateOne: {
        filter: { _id: item.productId },
        update: {
          $inc: { quantity: item.quantity },
          $push: {
            history: {
              $each: [{
                type: "entry",
                quantity: item.quantity,
                date: order.receivedAt,
                reason: `Order #${order._id.toString().slice(-6)} received`,
              }],
              $slice: -MAX_HISTORY,
            },
          },
        },
      },
    }));

    try {
      await Product.bulkWrite(ops);
    } catch (err) {
      // Roll the order back so it can be received again
      await Order.updateOne({ _id: order._id }, { $set: { status: "pending", receivedAt: null } });
      throw err;
    }
  }

  res.json(order);
}