const DB_ERROR_NAMES = [
  "MongoNetworkError",
  "MongoNetworkTimeoutError",
  "MongoServerSelectionError",
  "MongooseServerSelectionError",
  "MongoNotConnectedError",
  "MongoTopologyClosedError",
  "MongoPoolClearedError"
];

module.exports = function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Request body is not valid JSON." });
  }

  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ success: false, message: messages.join(" "), errors: messages });
  }

  if (err.name === "CastError") {
    return res.status(400).json({ success: false, message: `Invalid value for "${err.path}".` });
  }

  if (DB_ERROR_NAMES.includes(err.name)) {
    console.error(`[API] Database unavailable: ${err.message}`);
    return res.status(503).json({
      success: false,
      message:
        "The database connection was interrupted. Your saved assignments are safe. Please try again shortly.",
      // For writes we cannot know whether Atlas applied the change before the interruption.
      uncertain: req.method !== "GET"
    });
  }

  console.error("[API] Unexpected error:", err);
  res.status(500).json({ success: false, message: "Unexpected server error. Check the backend terminal for details." });
};
