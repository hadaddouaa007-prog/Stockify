import { Router } from "express";
import validateId from "../middleware/validateId.js";
import { getCategories, createCategory, updateCategory } from "../controllers/categoryController.js";

const router = Router();

router.get("/", getCategories);
router.post("/", createCategory);
router.put("/:id", validateId, updateCategory);

export default router;