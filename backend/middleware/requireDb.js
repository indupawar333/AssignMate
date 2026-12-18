const { isDbReady, getDbState } = require("../config/db");

// Never answer with fake data: if Atlas is unreachable, return 503.
module.exports = function requireDb(req, res, next) {
  if (!isDbReady()) {
    return res.status(503).json({
      success: false,
      message:
        "The database is unavailable right now. Your saved assignments are safe in MongoDB Atlas. The server is reconnecting automatically - please try again in a moment.",
      connection: getDbState().connection,
      uncertain: false
    });
  }
  next();
};
