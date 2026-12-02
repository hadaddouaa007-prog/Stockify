import Supplier from "../models/Supplier.js";
import Product from "../models/Product.js";
import Order from "../models/Order.js";
import { httpError } from "../utils/httpError.js";

const FIELDS = ["name", "email", "phone", "address"];
const pick = (obj) => Object.fromEntries(FIELDS.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

export async function getSuppliers(req, res) {
  res.json(await Supplier.find().sort({ name: 1 }));
}

export async function createSupplier(req, res) {
  const supplier = await Supplier.create(pick(req.body));
  res.status(201).json(supplier);
}

export async function updateSupplier(req, res) {
  const supplier = await Supplier.findByIdAndUpdate(
    req.params.id,
    { $set: pick(req.body) },
    { new: true, runValidators: true }
  );
  if (!supplier) throw httpError(404, "Supplier not found");
  res.json(supplier);
}

export async function deleteSupplier(req, res) {
  const [hasProducts, hasOrders] = await Promise.all([
    Product.exists({ supplierId: req.params.id }),
    Order.exists({ supplierId: req.params.id }),
  ]);
  if (hasProducts || hasOrders) {
    throw httpError(409, "Cannot delete: supplier is linked to products or orders");
  }
  const supplier = await Supplier.findByIdAndDelete(req.params.id);
  if (!supplier) throw httpError(404, "Supplier not found");
  res.json({ message: "Supplier deleted" });
}

// GET /api/suppliers/:id/orders
export async function getSupplierOrders(req, res) {
  if (!(await Supplier.exists({ _id: req.params.id }))) throw httpError(404, "Supplier not found");
  const orders = await Order.find({ supplierId: req.params.id })
    .populate("products.productId", "name")
    .sort({ orderDate: -1 })
    .limit(50);
  res.json(orders);
}