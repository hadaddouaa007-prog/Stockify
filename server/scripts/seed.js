import "dotenv/config";
import mongoose from "mongoose";
import { faker } from "@faker-js/faker";
import connectDB from "../config/db.js";
import Category from "../models/Category.js";
import Supplier from "../models/Supplier.js";
import Product from "../models/Product.js";
import Order from "../models/Order.js";

const PRODUCT_COUNT = 10500;
const SUPPLIER_COUNT = 15;
const ORDER_COUNT = 1800;
const BATCH_SIZE = 1000;
const DAY = 24 * 60 * 60 * 1000;

const now = Date.now();
const monthsAgo = (m) => new Date(now - m * 30 * DAY);

const CATEGORY_DEFS = [
  { name: "Electronics", description: "Computers, screens and accessories", nouns: ["Laptop", "Monitor", "Keyboard", "Mouse", "Router", "Webcam"], tags: ["tech", "office", "usb", "wireless"], price: [20, 1500] },
  { name: "Office Supplies", description: "Stationery and desk essentials", nouns: ["Notebook", "Pen Set", "Stapler", "Binder", "Marker", "Desk Organizer"], tags: ["paper", "stationery", "desk", "bulk"], price: [1, 60] },
  { name: "Furniture", description: "Chairs, desks and storage", nouns: ["Chair", "Desk", "Shelf", "Cabinet", "Table", "Drawer Unit"], tags: ["wood", "ergonomic", "storage", "modern"], price: [40, 900] },
  { name: "Tools", description: "Hand tools and power tools", nouns: ["Drill", "Hammer", "Screwdriver Set", "Wrench", "Saw", "Tape Measure"], tags: ["hardware", "workshop", "steel", "pro"], price: [5, 400] },
  { name: "Food & Beverages", description: "Packaged food and drinks", nouns: ["Coffee Beans", "Olive Oil", "Pasta", "Tea Box", "Juice Pack", "Snack Bar"], tags: ["organic", "pantry", "fresh", "bulk"], price: [1, 80] },
  { name: "Cleaning", description: "Cleaning products and equipment", nouns: ["Detergent", "Disinfectant", "Mop", "Sponge Pack", "Trash Bags", "Glass Cleaner"], tags: ["hygiene", "eco", "household", "refill"], price: [2, 70] },
  { name: "Safety Equipment", description: "Protective gear and signage", nouns: ["Helmet", "Gloves", "Safety Glasses", "First Aid Kit", "Fire Extinguisher", "Vest"], tags: ["protection", "certified", "workwear", "industrial"], price: [4, 250] },
  { name: "Packaging", description: "Boxes, tapes and shipping materials", nouns: ["Carton Box", "Packing Tape", "Bubble Wrap", "Label Roll", "Pallet Wrap", "Mailing Bag"], tags: ["shipping", "storage", "recyclable", "bulk"], price: [1, 120] },
];

const OUT_REASONS = ["Customer sale", "Internal use", "Damaged goods", "Return to supplier", "Inventory adjustment"];
const IN_REASONS = ["Restock", "Customer return", "Inventory adjustment"];

const rand = (min, max) => faker.number.int({ min, max });
const round2 = (n) => Math.round(n * 100) / 100;

async function seed() {
  await connectDB();

  console.log("Clearing existing data...");
  await Promise.all([Order.deleteMany({}), Product.deleteMany({}), Supplier.deleteMany({}), Category.deleteMany({})]);

  // ---------- Categories ----------
  const categories = await Category.insertMany(
    CATEGORY_DEFS.map((c) => ({ name: c.name, description: c.description, createdAt: monthsAgo(36) }))
  );
  console.log(`Categories: ${categories.length}`);
  const suppliers = await Supplier.insertMany(
    Array.from({ length: SUPPLIER_COUNT }, () => {
      const company = faker.company.name();
      return {
        name: company,
        email: faker.internet.email({ firstName: "contact", lastName: faker.string.alphanumeric(5) }).toLowerCase(),
        phone: faker.phone.number(),
        address: `${faker.location.streetAddress()}, ${faker.location.city()}`,
        createdAt: faker.date.between({ from: monthsAgo(36), to: monthsAgo(30) }),
      };
    })
  );
  console.log(`Suppliers: ${suppliers.length}`);

  const products = [];
  const productsBySupplier = new Map(suppliers.map((s) => [s._id.toString(), []]));

  for (let i = 0; i < PRODUCT_COUNT; i++) {
    const idx = rand(0, categories.length - 1);
    const def = CATEGORY_DEFS[idx];
    const supplier = faker.helpers.arrayElement(suppliers);
    const createdAt = faker.date.between({ from: monthsAgo(30), to: monthsAgo(18) });

    const product = {
      _id: new mongoose.Types.ObjectId(),
      name: `${faker.commerce.productAdjective()} ${faker.helpers.arrayElement(def.nouns)} ${faker.string.alphanumeric(4).toUpperCase()}`,
      description: faker.commerce.productDescription(),
      categoryId: categories[idx]._id,
      supplierId: supplier._id,
      price: faker.number.float({ min: def.price[0], max: def.price[1], fractionDigits: 2 }),
      minStock: rand(5, 40),
      tags: faker.helpers.arrayElements(def.tags, rand(2, 3)),
      createdAt,
      history: [{ type: "entry", quantity: rand(50, 400), date: createdAt, reason: "Initial stock" }],
      _lowStock: Math.random() < 0.12, 
    };


    const extra = rand(2, 6);
    for (let k = 0; k < extra; k++) {
      const isEntry = Math.random() < 0.35;
      product.history.push({
        type: isEntry ? "entry" : "exit",
        quantity: isEntry ? rand(20, 200) : rand(1, 80),
        date: faker.date.between({ from: createdAt, to: new Date(now) }),
        reason: faker.helpers.arrayElement(isEntry ? IN_REASONS : OUT_REASONS),
      });
    }

    products.push(product);
    productsBySupplier.get(supplier._id.toString()).push(product);
  }

  const productById = new Map(products.map((p) => [p._id.toString(), p]));

  // ---------- Orders ----------
  const orders = [];
  for (let i = 0; i < ORDER_COUNT; i++) {
    const supplier = faker.helpers.arrayElement(suppliers);
    const pool = productsBySupplier.get(supplier._id.toString());
    if (pool.length === 0) continue;

    const orderDate = faker.date.between({ from: monthsAgo(18), to: new Date(now - 2 * DAY) });
    const chosen = faker.helpers.arrayElements(pool, Math.min(pool.length, rand(1, 5)));
    const items = chosen.map((p) => ({
      productId: p._id,
      quantity: rand(10, 200),
      unitPrice: round2(p.price * 0.7), 
    }));
    const totalAmount = round2(items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0));

    const roll = Math.random();
    const status = roll < 0.6 ? "received" : roll < 0.85 ? "pending" : "cancelled";
    const order = { _id: new mongoose.Types.ObjectId(), supplierId: supplier._id, orderDate, products: items, totalAmount, status, receivedAt: null };

    if (status === "received") {
      const receivedAt = new Date(Math.min(now, orderDate.getTime() + rand(1, 10) * DAY));
      order.receivedAt = receivedAt;

      for (const it of items) {
        productById.get(it.productId.toString()).history.push({
          type: "entry",
          quantity: it.quantity,
          date: receivedAt,
          reason: `Order #${order._id.toString().slice(-6)} received`,
        });
      }
    }
    orders.push(order);
  }


  for (const p of products) {
    p.history.sort((a, b) => a.date - b.date);

    let stock = 0;
    const cleaned = [];
    for (const m of p.history) {
      if (m.type === "entry") {
        stock += m.quantity;
        cleaned.push(m);
      } else {
        const qty = Math.min(m.quantity, stock); 
        if (qty > 0) {
          stock -= qty;
          cleaned.push({ ...m, quantity: qty });
        }
      }
    }

    if (p._lowStock && stock > p.minStock) {
      const target = rand(0, p.minStock);
      const last = cleaned[cleaned.length - 1].date.getTime();
      cleaned.push({
        type: "exit",
        quantity: stock - target,
        date: new Date(Math.min(now, last + DAY)),
        reason: "Customer sale",
      });
      stock = target;
    }

    p.history = cleaned;
    p.quantity = stock;
    delete p._lowStock;
  }

  // ---------- Insert in batches ----------
  for (let i = 0; i < products.length; i += BATCH_SIZE) {
    await Product.insertMany(products.slice(i, i + BATCH_SIZE), { ordered: false });
    process.stdout.write(`\rProducts inserted: ${Math.min(i + BATCH_SIZE, products.length)}/${products.length}`);
  }
  console.log();
  await Order.insertMany(orders, { ordered: false });
  console.log(`Orders inserted: ${orders.length}`);

  console.log("Building indexes...");
  await Promise.all([Product.syncIndexes(), Order.syncIndexes(), Category.syncIndexes(), Supplier.syncIndexes()]);

  const lowStock = await Product.countDocuments({ $expr: { $lte: ["$quantity", "$minStock"] } });
  console.log("\n===== Seed summary =====");
  console.log("Categories:", await Category.countDocuments());
  console.log("Suppliers :", await Supplier.countDocuments());
  console.log("Products  :", await Product.countDocuments());
  console.log("Orders    :", await Order.countDocuments());
  console.log("Low stock :", lowStock);

  await mongoose.disconnect();
  console.log("Done.");
}

seed().catch(async (err) => {
  console.error("Seed failed:", err);
  await mongoose.disconnect();
  process.exit(1);
});