const INDICATOR = {
  connected: { cls: "green", label: "Database Connected" },
  reconnecting: { cls: "yellow", label: "Reconnecting to database..." },
  disconnected: { cls: "red", label: "Database Disconnected" },
  unreachable: { cls: "red", label: "Backend not reachable" },
  checking: { cls: "yellow", label: "Checking database..." }
};

export default function Navbar({ title, subtitle, db, onRefresh, refreshing }) {
  const look = INDICATOR[db.connection] || INDICATOR.disconnected;
  const detail =
    db.connection === "connected" ? `Atlas: ${db.databaseName}` : db.message;

  return (
    <header className="navbar">
      <div>
        <h1>{title}</h1>
        <p className="subtitle">{subtitle}</p>
      </div>
      <div className="navbar-right">
        <div className={`db-status db-${look.cls}`} role="status" aria-live="polite" title={detail}>
          <span className="db-dot" aria-hidden="true" />
          <span>
            <strong>{look.label}</strong>
            <small>{detail}</small>
          </span>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onRefresh} disabled={refreshing}>
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>
    </header>
  );
}
