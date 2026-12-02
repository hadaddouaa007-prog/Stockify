import { Router } from "express";
import validateId from "../middleware/validateId.js";
import { getOrders, getOrder, createOrder, updateOrder } from "../controllers/orderController.js";

const router = Router();

router.get("/", getOrders);
router.get("/:id", validateId, getOrder);
router.post("/", createOrder);
router.put("/:id", validateId, updateOrder);

export default router;