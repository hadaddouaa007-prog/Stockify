import Category from "../models/Category.js";
import { httpError } from "../utils/httpError.js";

export async function getCategories(req, res) {
  res.json(await Category.find().sort({ name: 1 }));
}

export async function createCategory(req, res) {
  const { name, description } = req.body;
  const category = await Category.create({ name, description });
  res.status(201).json(category);
}

export async function updateCategory(req, res) {
  const { name, description } = req.body;
  const category = await Category.findByIdAndUpdate(
    req.params.id,
    { $set: { name, description } },
    { new: true, runValidators: true }
  );
  if (!category) throw httpError(404, "Category not found");
  res.json(category);
}