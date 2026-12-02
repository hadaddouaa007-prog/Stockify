import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema({
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
  orderDate: { type: Date, default: Date.now },
  products: {
    type: [orderItemSchema],
    validate: [(v) => v.length > 0, "An order must contain at least one product"],
  },
  totalAmount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["pending", "received", "cancelled"], default: "pending" },
  receivedAt: { type: Date, default: null }, // prevents receiving an order twice
});

orderSchema.index({ supplierId: 1 });
orderSchema.index({ orderDate: 1 });
orderSchema.index({ status: 1 });

export default mongoose.model("Order", orderSchema);