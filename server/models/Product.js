import mongoose from "mongoose";
const movementSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["entry", "exit"], required: true },
    quantity: { type: Number, required: true, min: 1 },
    date: { type: Date, default: Date.now },
    reason: { type: String, trim: true, default: "" },
  },
  { _id: false }
);
const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: "" },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 0, default: 0 },
  minStock: { type: Number, required: true, min: 0, default: 10 },
  tags: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
  history: { type: [movementSchema], default: [] },
});
productSchema.index(
  { name: "text", description: "text", tags: "text" },
  { weights: { name: 10, tags: 5, description: 1 }, name: "product_text_idx" }
);
productSchema.index({ categoryId: 1, price: 1 });
productSchema.index({ supplierId: 1 });
productSchema.index({ quantity: 1 });

export default mongoose.model("Product", productSchema);