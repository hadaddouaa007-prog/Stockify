import { Router } from "express";
import {
  getOverview, getCategoryStats, getLowStock,
  getMonthlyOrders, getSupplierStats, getInventoryValue,
} from "../controllers/statsController.js";

const router = Router();

router.get("/overview", getOverview);
router.get("/categories", getCategoryStats);
router.get("/low-stock", getLowStock);
router.get("/monthly-orders", getMonthlyOrders);
router.get("/suppliers", getSupplierStats);
router.get("/inventory-value", getInventoryValue);

export default router;