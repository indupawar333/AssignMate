const mongoose = require("mongoose");

const EXPECTED_DB = "AssignMate";
const RECONNECT_GRACE_MS = 60 * 1000; // after this long without recovery the status turns red

// If MongoDB is unreachable, fail immediately instead of silently queueing queries.
mongoose.set("bufferCommands", false);

const state = { connection: "disconnected", lastError: null, lastChange: null };
let graceTimer = null;

function setConnection(connection, err) {
  state.connection = connection;
  state.lastChange = new Date().toISOString();
  if (err) state.lastError = err.message;
  if (connection === "connected") state.lastError = null;
  console.log(
    `[MongoDB] ${new Date().toLocaleTimeString()} - ${connection.toUpperCase()}${err ? ": " + err.message : ""}`
  );
}

// ---- Connection event monitoring -------------------------------------------
// The MongoDB driver keeps retrying in the background after the first successful
// connection. These handlers only observe it and expose the state to /api/health.
const conn = mongoose.connection;

conn.on("connected", () => {
  clearTimeout(graceTimer);
  setConnection("connected");
});

conn.on("reconnected", () => {
  clearTimeout(graceTimer);
  setConnection("connected");
});

conn.on("disconnected", () => {
  setConnection("reconnecting"); // yellow: the driver is trying to recover
  clearTimeout(graceTimer);
  graceTimer = setTimeout(() => {
    if (mongoose.connection.readyState !== 1) setConnection("disconnected"); // red
  }, RECONNECT_GRACE_MS);
});

conn.on("error", (err) => {
  state.lastError = err.message;
  console.error(`[MongoDB] Connection error: ${err.message}`);
});

conn.on("close", () => {
  clearTimeout(graceTimer);
  setConnection("disconnected");
});

// ---- Configuration checks --------------------------------------------------
function validateConfig() {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    throw new Error(
      "MONGO_URI is not defined. Copy backend/.env.example to backend/.env and set MONGO_URI."
    );
  }
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
    throw new Error('MONGO_URI must start with "mongodb+srv://" (or "mongodb://").');
  }
  if (/USERNAME|PASSWORD|CLUSTER/.test(uri)) {
    throw new Error(
      "MONGO_URI still contains the placeholders USERNAME / PASSWORD / CLUSTER. Paste your real Atlas connection string."
    );
  }

  const authority = uri.replace(/^mongodb(\+srv)?:\/\//, "").split("/")[0];
  if ((authority.match(/@/g) || []).length > 1) {
    throw new Error(
      'The password in MONGO_URI contains an unencoded "@". URL-encode special characters (@ becomes %40).'
    );
  }

  const match = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/);
  const dbName = match ? decodeURIComponent(match[1]) : "";
  if (dbName !== EXPECTED_DB) {
    throw new Error(
      `The database name in MONGO_URI must be "${EXPECTED_DB}" (found "${dbName || "none"}"). ` +
        `It goes between the host and "?", e.g. ...mongodb.net/${EXPECTED_DB}?retryWrites=true&w=majority`
    );
  }
  return uri;
}

// Pool + timeout settings supported by Mongoose 8 / MongoDB driver 6.
const connectionOptions = {
  maxPoolSize: 10,
  minPoolSize: 1,
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  heartbeatFrequencyMS: 10000, // notice outages and recoveries quickly
  family: 4 // avoids IPv6 DNS problems on some college/home networks
};

function explainConnectionError(err) {
  const msg = String(err && err.message);
  if (/bad auth|authentication failed/i.test(msg)) {
    return "Wrong database username or password. Check the Database Access user in Atlas and the encoding of special characters in the password.";
  }
  if (/ENOTFOUND|querySrv|EAI_AGAIN/i.test(msg)) {
    return "The cluster address could not be resolved. Check the cluster host in MONGO_URI and your internet connection / DNS.";
  }
  if (/ECONNREFUSED/i.test(msg)) {
    return "The connection was refused. Check your internet connection, firewall or VPN, and that the cluster is running (not paused).";
  }
  if (/Could not connect to any servers|ReplicaSetNoPrimary|Server selection timed out/i.test(msg)) {
    return "Atlas did not answer. Most likely your current IP address is not in Atlas > Network Access, or the cluster is paused.";
  }
  return "See the error above and the Troubleshooting section of the README.";
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const envInt = (name, fallback) => {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
// Wrong credentials will not fix themselves, so do not keep retrying them.
const isPermanentError = (err) => /bad auth|authentication failed/i.test(String(err && err.message));

// ---- Lightweight health ping (no reads, no writes) -------------------------
let lastPing = { ok: false, ms: null, at: null, error: "Not checked yet" };

async function pingDb({ timeoutMs = 5000, maxAgeMs = 0 } = {}) {
  if (maxAgeMs && lastPing.at && Date.now() - lastPing.at < maxAgeMs) return lastPing;

  const remember = (result) => {
    lastPing = { ...result, at: Date.now() };
    return lastPing;
  };
  if (mongoose.connection.readyState !== 1) return remember({ ok: false, ms: null, error: "Not connected" });

  const started = Date.now();
  let timer;
  try {
    await Promise.race([
      mongoose.connection.db.admin().ping(), // the "ping" command: tiny, read-only
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Ping timed out after ${timeoutMs} ms`)), timeoutMs);
      })
    ]);
    return remember({ ok: true, ms: Date.now() - started, error: null });
  } catch (err) {
    return remember({ ok: false, ms: null, error: err.message });
  } finally {
    clearTimeout(timer);
  }
}

// ---- Connect with exponential backoff --------------------------------------
let connecting = null; // only one connect attempt can be in flight => never two connections

async function connectOnce(uri) {
  await mongoose.connect(uri, connectionOptions);
  await mongoose.connection.db.admin().ping(); // proves the server really answers
  if (mongoose.connection.name !== EXPECTED_DB) {
    throw new Error(`Connected to "${mongoose.connection.name}" instead of "${EXPECTED_DB}".`);
  }
}

function connectDB() {
  if (connecting) return connecting; // reuse the in-flight attempt
  connecting = (async () => {
    const uri = validateConfig(); // configuration mistakes fail immediately, no retry
    const maxAttempts = Math.max(1, envInt("DB_MAX_STARTUP_ATTEMPTS", 8));

    for (let attempt = 1; ; attempt += 1) {
      try {
        await connectOnce(uri);
        if (attempt > 1) console.log(`[MongoDB] Connected after ${attempt} attempts.`);
        return;
      } catch (err) {
        if (isPermanentError(err) || attempt >= maxAttempts) throw err;
        const ceiling = Math.min(30000, 1000 * 2 ** (attempt - 1)); // 1s, 2s, 4s ... capped at 30s
        const delay = Math.round(ceiling / 2 + Math.random() * (ceiling / 2)); // jitter
        console.warn(
          `[MongoDB] Attempt ${attempt}/${maxAttempts} failed: ${err.message}. Retrying in ${(delay / 1000).toFixed(1)}s...`
        );
        try {
          await mongoose.disconnect(); // drop the failed client before trying again
        } catch (_) {
          /* nothing to close */
        }
        await sleep(delay);
      }
    }
  })().finally(() => {
    connecting = null;
  });
  return connecting;
}

async function closeDB() {
  stopMonitors();
  await mongoose.connection.close();
}

// ---- Long-running monitors --------------------------------------------------
const timers = [];
let recovering = false;

// Safety net: the driver normally reconnects by itself. If the app stays disconnected
// for a long time, close the old client first and then connect again, so there is
// never more than one connection pool.
async function forceReconnect(reason) {
  if (recovering || connecting) return;
  recovering = true;
  console.warn(`[MongoDB] Forcing a clean reconnect (${reason})...`);
  try {
    try {
      await mongoose.connection.close();
    } catch (_) {
      /* already closed */
    }
    await connectDB();
    console.log("[MongoDB] Clean reconnect succeeded.");
  } catch (err) {
    console.error(`[MongoDB] Clean reconnect failed: ${err.message}. Will try again later.`);
  } finally {
    recovering = false;
  }
}

function startMonitors() {
  const forceAfterMin = envInt("DB_FORCE_RECONNECT_AFTER_MIN", 10);
  const healthHours = envInt("DB_HEALTHCHECK_INTERVAL_HOURS", 24);

  if (forceAfterMin > 0) {
    let downSince = null;
    const watchdog = setInterval(() => {
      if (mongoose.connection.readyState === 1) {
        downSince = null;
        return;
      }
      if (!downSince) downSince = Date.now();
      if (Date.now() - downSince >= forceAfterMin * 60000) {
        downSince = Date.now();
        forceReconnect(`not connected for ${forceAfterMin} min`);
      }
    }, 30000);
    watchdog.unref(); // never keeps the process alive on its own
    timers.push(watchdog);
  }

  if (healthHours > 0) {
    const scheduled = setInterval(async () => {
      const r = await pingDb({ timeoutMs: 10000 });
      if (r.ok) console.log(`[MongoDB] Scheduled health check OK (${r.ms} ms).`);
      else console.error(`[MongoDB] Scheduled health check FAILED: ${r.error}`);
    }, healthHours * 3600 * 1000);
    scheduled.unref();
    timers.push(scheduled);
    console.log(`[MongoDB] Scheduled health check enabled: every ${healthHours} h (ping only).`);
  }
}

function stopMonitors() {
  timers.forEach((t) => clearInterval(t));
  timers.length = 0;
}

const isDbReady = () => mongoose.connection.readyState === 1;

const getDbState = () => ({
  connection: state.connection, // "connected" | "reconnecting" | "disconnected"
  readyState: mongoose.connection.readyState,
  databaseName: mongoose.connection.name || EXPECTED_DB,
  lastError: state.lastError,
  lastChange: state.lastChange
});

module.exports = {
  connectDB,
  closeDB,
  pingDb,
  startMonitors,
  stopMonitors,
  isDbReady,
  getDbState,
  explainConnectionError,
  EXPECTED_DB
};
