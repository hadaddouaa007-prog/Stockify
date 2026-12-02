import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Supplier from "../models/Supplier.js";
import Order from "../models/Order.js";

// Reusable expressions
const stockValue = { $multiply: ["$price", "$quantity"] };
const isLowStock = { $lte: ["$quantity", "$minStock"] };

// GET /api/stats/overview
// One $facet on products + counts on the small collections + orders grouped by status
export async function getOverview(req, res) {
  const [productStats, ordersByStatus, totalCategories, totalSuppliers] = await Promise.all([
    Product.aggregate([
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalProducts: { $sum: 1 },
                totalUnits: { $sum: "$quantity" },
                inventoryValue: { $sum: stockValue },
              },
            },
          ],
          lowStock: [{ $match: { $expr: isLowStock } }, { $count: "count" }],
          outOfStock: [{ $match: { quantity: 0 } }, { $count: "count" }],
        },
      },
    ]),
    Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Category.countDocuments(),
    Supplier.countDocuments(),
  ]);

  const f = productStats[0];
  const totals = f.totals[0] || { totalProducts: 0, totalUnits: 0, inventoryValue: 0 };
  const orders = { pending: 0, received: 0, cancelled: 0 };
  ordersByStatus.forEach((o) => (orders[o._id] = o.count));

  res.json({
    totalProducts: totals.totalProducts,
    totalUnits: totals.totalUnits,
    inventoryValue: Math.round(totals.inventoryValue * 100) / 100,
    lowStockCount: f.lowStock[0]?.count || 0,
    outOfStockCount: f.outOfStock[0]?.count || 0,
    totalCategories,
    totalSuppliers,
    orders,
  });
}

// GET /api/stats/categories  (products grouped by category)
export async function getCategoryStats(req, res) {
  const data = await Product.aggregate([
    {
      $group: {
        _id: "$categoryId",
        productCount: { $sum: 1 },
        totalUnits: { $sum: "$quantity" },
        totalValue: { $sum: stockValue },
        avgPrice: { $avg: "$price" },
        lowStockCount: { $sum: { $cond: [isLowStock, 1, 0] } },
      },
    },
    { $lookup: { from: Category.collection.name, localField: "_id", foreignField: "_id", as: "category" } },
    { $unwind: "$category" },
    {
      $project: {
        _id: 1,
        name: "$category.name",
        productCount: 1,
        totalUnits: 1,
        totalValue: { $round: ["$totalValue", 2] },
        avgPrice: { $round: ["$avgPrice", 2] },
        lowStockCount: 1,
      },
    },
    { $sort: { productCount: -1, name: 1 } },
  ]);
  res.json(data);
}

// GET /api/stats/low-stock?limit=20  (quantity <= minStock, most critical first)
export async function getLowStock(req, res) {
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);

  const [result] = await Product.aggregate([
    { $match: { $expr: isLowStock } },
    {
      $facet: {
        total: [{ $count: "count" }],
        data: [
          { $addFields: { deficit: { $subtract: ["$minStock", "$quantity"] } } },
          { $sort: { deficit: -1, _id: 1 } },
          { $limit: limit },
          { $lookup: { from: Category.collection.name, localField: "categoryId", foreignField: "_id", as: "category" } },
          { $lookup: { from: Supplier.collection.name, localField: "supplierId", foreignField: "_id", as: "supplier" } },
          { $unwind: "$category" },
          { $unwind: "$supplier" },
          {
            $project: {
              name: 1,
              quantity: 1,
              minStock: 1,
              deficit: 1,
              price: 1,
              category: "$category.name",
              supplier: "$supplier.name",
            },
          },
        ],
      },
    },
  ]);

  res.json({ total: result.total[0]?.count || 0, data: result.data });
}

// GET /api/stats/monthly-orders?year=2026  (cancelled orders are excluded)
export async function getMonthlyOrders(req, res) {
  const match = { status: { $ne: "cancelled" } };
  const year = parseInt(req.query.year);
  if (year) match.orderDate = { $gte: new Date(Date.UTC(year, 0, 1)), $lt: new Date(Date.UTC(year + 1, 0, 1)) };

  const data = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id: { year: { $year: "$orderDate" }, month: { $month: "$orderDate" } },
        orderCount: { $sum: 1 },
        totalAmount: { $sum: "$totalAmount" },
        avgAmount: { $avg: "$totalAmount" },
      },
    },
    { $sort: { "_id.year": 1, "_id.month": 1 } },
    {
      $project: {
        _id: 0,
        year: "$_id.year",
        month: "$_id.month",
        label: {
          $concat: [
            { $toString: "$_id.year" },
            "-",
            { $cond: [{ $lt: ["$_id.month", 10] }, { $concat: ["0", { $toString: "$_id.month" }] }, { $toString: "$_id.month" }] },
          ],
        },
        orderCount: 1,
        totalAmount: { $round: ["$totalAmount", 2] },
        avgAmount: { $round: ["$avgAmount", 2] },
      },
    },
  ]);
  res.json(data);
}

// GET /api/stats/suppliers?limit=10  (ranked by number of orders)
export async function getSupplierStats(req, res) {
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);

  const data = await Order.aggregate([
    {
      $group: {
        _id: "$supplierId",
        orderCount: { $sum: 1 },
        totalAmount: { $sum: "$totalAmount" },
        receivedCount: { $sum: { $cond: [{ $eq: ["$status", "received"] }, 1, 0] } },
        pendingCount: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
      },
    },
    { $sort: { orderCount: -1, _id: 1 } },
    { $limit: limit },
    { $lookup: { from: Supplier.collection.name, localField: "_id", foreignField: "_id", as: "supplier" } },
    { $unwind: "$supplier" },
    {
      $project: {
        _id: 1,
        name: "$supplier.name",
        email: "$supplier.email",
        orderCount: 1,
        receivedCount: 1,
        pendingCount: 1,
        totalAmount: { $round: ["$totalAmount", 2] },
      },
    },
  ]);
  res.json(data);
}

// GET /api/stats/inventory-value  (total stock value with $sum + top 5 most valuable products)
export async function getInventoryValue(req, res) {
  const [result] = await Product.aggregate([
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalValue: { $sum: stockValue },
              totalUnits: { $sum: "$quantity" },
              productCount: { $sum: 1 },
              avgPrice: { $avg: "$price" },
            },
          },
          {
            $project: {
              _id: 0,
              totalValue: { $round: ["$totalValue", 2] },
              totalUnits: 1,
              productCount: 1,
              avgPrice: { $round: ["$avgPrice", 2] },
            },
          },
        ],
        topValuable: [
          { $project: { name: 1, price: 1, quantity: 1, value: { $round: [stockValue, 2] } } },
          { $sort: { value: -1, _id: 1 } },
          { $limit: 5 },
        ],
      },
    },
  ]);

  res.json({
    ...(result.summary[0] || { totalValue: 0, totalUnits: 0, productCount: 0, avgPrice: 0 }),
    topValuable: result.topValuable,
  });
}