import { Router } from "express";
import validateId from "../middleware/validateId.js";
import {
  getSuppliers, createSupplier, updateSupplier, deleteSupplier, getSupplierOrders,
} from "../controllers/supplierController.js";

const router = Router();

router.get("/", getSuppliers);
router.post("/", createSupplier);
router.put("/:id", validateId, updateSupplier);
router.delete("/:id", validateId, deleteSupplier);
router.get("/:id/orders", validateId, getSupplierOrders);

export default router;