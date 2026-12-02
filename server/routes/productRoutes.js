import { Router } from "express";
import validateId from "../middleware/validateId.js";
import {
  getProducts, searchProducts, getProduct, createProduct,
  updateProduct, deleteProduct, addMovement,
} from "../controllers/productController.js";

const router = Router();

router.get("/", getProducts);
router.get("/search", searchProducts); // must stay BEFORE "/:id"
router.post("/", createProduct);
router.get("/:id", validateId, getProduct);
router.put("/:id", validateId, updateProduct);
router.delete("/:id", validateId, deleteProduct);
router.post("/:id/movements", validateId, addMovement);

export default router;