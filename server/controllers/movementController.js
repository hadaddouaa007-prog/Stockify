import mongoose from "mongoose";
import Product from "../models/Product.js";
import { httpError } from "../utils/httpError.js";

// GET /api/movements?page=1&limit=20&type=entry|exit&productId=...
export async function getMovements(req, res) {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
  const { type, productId } = req.query;

  if (type && !["entry", "exit"].includes(type))
    throw httpError(400, "Type must be 'entry' or 'exit'");
  if (productId && !mongoose.isValidObjectId(productId))
    throw httpError(400, "Invalid productId");

  const pipeline = [];
  if (productId)
    pipeline.push({ $match: { _id: new mongoose.Types.ObjectId(productId) } });
  pipeline.push({ $project: { name: 1, history: 1 } }, { $unwind: "$history" });
  if (type) pipeline.push({ $match: { "history.type": type } });
  pipeline.push(
    { $sort: { "history.date": -1, _id: 1 } },
    {
      $facet: {
        total: [{ $count: "count" }],
        data: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              productId: "$_id",
              productName: "$name",
              type: "$history.type",
              quantity: "$history.quantity",
              date: "$history.date",
              reason: "$history.reason",
            },
          },
        ],
      },
    },
  );

  const [result] = await Product.aggregate(pipeline).allowDiskUse(true);
  const total = result.total[0]?.count || 0;
  res.json({
    data: result.data,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
}
