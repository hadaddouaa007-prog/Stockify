export default function errorHandler(err, req, res, next) {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON body" });
  }
  if (err.name === "ValidationError") {
    const message = Object.values(err.errors).map((e) => e.message).join(", ");
    return res.status(400).json({ message });
  }
  if (err.name === "CastError") {
    return res.status(400).json({ message: `Invalid value for "${err.path}"` });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: "Duplicate value: this item already exists" });
  }
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Server error" });
}