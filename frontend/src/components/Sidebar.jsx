const ITEMS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "add", label: "Add Assignment" },
  { id: "manage", label: "Manage Assignments" },
  { id: "analytics", label: "Analytics" }
];

export default function Sidebar({ page, pendingCount }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">AM</span>
        <div>
          <div className="brand-name">AssignMate</div>
          <div className="brand-tag">Your Personal Study Planner</div>
        </div>
      </div>
      <nav aria-label="Main">
        <ul className="nav-list">
          {ITEMS.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className={page === item.id ? "nav-link active" : "nav-link"}
                aria-current={page === item.id ? "page" : undefined}
              >
                {item.label}
                {item.id === "manage" && pendingCount > 0 && (
                  <span className="nav-count" title="Pending assignments">{pendingCount}</span>
                )}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
