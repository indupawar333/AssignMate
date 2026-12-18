const mongoose = require("mongoose");
const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const path = require("path");
const fs = require("fs");

const ENV_PATH = path.join(__dirname, ".env");

function fail(step, message, hint) {
  console.error(`\n${step} FAILED`);
  console.error(`Error: ${message}`);
  if (hint) console.error(`Hint: ${hint}`);
  console.error("\nThe server was NOT started.");
  process.exit(1);
}

// ---------------------------------------------------------------- [1/3]
console.log("[1/3] Loading environment variables...");
if (!fs.existsSync(ENV_PATH)) {
  fail("[1/3]", "backend/.env was not found.", "Copy backend/.env.example to backend/.env and fill in MONGO_URI.");
}
require("dotenv").config({ path: ENV_PATH });

const express = require("express");
const cors = require("cors");
const { connectDB, closeDB, pingDb, startMonitors, getDbState, explainConnectionError, EXPECTED_DB } = require("./config/db");
const Assignment = require("./models/Assignment");
const requireDb = require("./middleware/requireDb");
const errorHandler = require("./middleware/errorHandler");
const assignmentRoutes = require("./routes/assignmentRoutes");

const PORT = Number(process.env.PORT) || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

const app = express();

app.use(cors({ origin: [...new Set([CLIENT_URL, CLIENT_URL.replace("localhost", "127.0.0.1")])] }));
app.use(express.json({ limit: "100kb" }));

// Health check for you, the React app and uptime monitors. It runs the MongoDB "ping"
// command (read-only, tiny) and caches the result for 5 s, so frequent polling stays cheap.
async function healthHandler(req, res) {
  const db = getDbState();
  const ping = await pingDb({ timeoutMs: 5000, maxAgeMs: 5000 });
  const body = {
    databaseName: db.databaseName,
    connection: db.connection,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  };

  if (ping.ok) {
    return res.status(200).json({ status: "OK", database: "MongoDB connected", pingMs: ping.ms, ...body });
  }
  res.status(503).json({
    status: "ERROR",
    database: "MongoDB disconnected",
    message:
      db.connection === "reconnecting"
        ? "Reconnecting to MongoDB Atlas..."
        : "MongoDB Atlas is unreachable. Check your internet connection and Atlas Network Access.",
    lastError: ping.error || db.lastError,
    ...body
  });
}
app.get(["/health", "/api/health"], healthHandler); // /api/health is used by the React app

app.use("/api/assignments", requireDb, assignmentRoutes);

app.use("/api", (req, res) => res.status(404).json({ success: false, message: "API route not found." }));
app.use(errorHandler);

async function start() {
  // -------------------------------------------------------------- [2/3]
  console.log("[2/3] Connecting to MongoDB Atlas...");
  try {
    await connectDB();
    console.log("Checking Assignment model...");
console.log("Model:", Assignment.modelName);
console.log("Collection:", Assignment.collection.name);
console.log("Database:", mongoose.connection.name);
console.log("Model DB same:", Assignment.db === mongoose.connection);
console.log("Model DB ready:", Assignment.db.readyState);
console.log("Model native DB exists:", !!Assignment.db.db);
console.log("Main native DB exists:", !!mongoose.connection.db);
await Assignment.init();

console.log("Assignment model initialized successfully!"); // makes sure the unique index that prevents duplicates exists
  } catch (err) {
  console.error("FULL ERROR DETAILS:");
  console.error(err.stack);
  fail("[2/3]", err.message, explainConnectionError(err));
}

  // -------------------------------------------------------------- [3/3]
  console.log("[3/3] MongoDB connected successfully!");
  startMonitors(); // reconnect watchdog + 24 h ping (see backend/.env.example)

  const server = app.listen(PORT, () => {
    console.log("");
    console.log(`Database: ${EXPECTED_DB}`);
    console.log(`Server: http://localhost:${PORT}`);
    console.log(`API: http://localhost:${PORT}/api/assignments`);
    console.log(`Health: http://localhost:${PORT}/health`);
    console.log("Status: READY");
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(`\nPort ${PORT} is already in use. Stop the other process or change PORT in backend/.env.`);
    } else {
      console.error("\nServer error:", err.message);
    }
    process.exit(1);
  });

  const shutdown = async () => {
    console.log("\nShutting down...");
    server.close();
    try {
      await closeDB();
    } finally {
      process.exit(0);
    }
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

process.on("unhandledRejection", (reason) => console.error("Unhandled promise rejection:", reason));

start();
