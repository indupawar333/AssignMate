import { useMemo } from "react";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import AssignmentCard from "../components/AssignmentCard.jsx";
import StateBox from "../components/StateBox.jsx";
import { computeStats } from "../utils/stats.js";
import { getDeadlineInfo, formatDate } from "../utils/deadline.js";
import { subjectColor } from "../utils/subjectColor.js";

export default function Dashboard({ assignments, loading, loadError, refresh }) {
  const stats = useMemo(() => computeStats(assignments), [assignments]);

  const recent = useMemo(
    () => [...assignments].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 4),
    [assignments]
  );
  const upcoming = useMemo(
    () =>
      assignments
        .filter((a) => a.status === "Pending")
        .sort((a, b) => a.deadline.localeCompare(b.deadline))
        .slice(0, 6),
    [assignments]
  );

  if (loading) return <StateBox kind="loading" title="Loading your assignments from MongoDB Atlas..." />;
  if (loadError && assignments.length === 0) {
    return (
      <StateBox kind="error" title="Could not load assignments" text={loadError} actionLabel="Try again" onAction={refresh} />
    );
  }

  const tiles = [
    { label: "Total assignments", value: stats.total, tone: "neutral" },
    { label: "Pending", value: stats.pending, tone: "pending" },
    { label: "Completed", value: stats.completed, tone: "done" },
    { label: "Overdue", value: stats.overdue, tone: "overdue" },
    { label: "Due soon", value: stats.dueSoon, tone: "soon" },
    { label: "Completion", value: `${stats.percent}%`, tone: "done" }
  ];

  const pie = [
    { name: "Pending", value: stats.pending, fill: "#D97706" },
    { name: "Completed", value: stats.completed, fill: "#0E7C7B" }
  ];

  return (
    <div className="page">
      {loadError && <p className="inline-warning" role="alert">{loadError} Showing the last data loaded from Atlas.</p>}

      <section className="tiles" aria-label="Summary">
        {tiles.map((t) => (
          <div key={t.label} className={`tile tile-${t.tone}`}>
            <span className="tile-value">{t.value}</span>
            <span className="tile-label">{t.label}</span>
          </div>
        ))}
      </section>

      {stats.total === 0 ? (
        <StateBox
          kind="empty"
          title="No assignments yet"
          text="Add your first assignment and it will be saved to MongoDB Atlas."
          actionLabel="Add an assignment"
          onAction={() => (window.location.hash = "add")}
        />
      ) : (
        <>
          <div className="grid-2">
            <section className="panel">
              <h2>Upcoming deadlines</h2>
              {upcoming.length === 0 ? (
                <p className="muted">Nothing pending. Every assignment is completed.</p>
              ) : (
                <ul className="deadline-list">
                  {upcoming.map((a) => {
                    const info = getDeadlineInfo(a);
                    return (
                      <li key={a._id} className={`deadline-row row-${info.key}`}>
                        <div>
                          <strong>{a.title}</strong>
                          <span className="muted">
                            <i className="dot" style={{ background: subjectColor(a.subject) }} aria-hidden="true" /> {a.subject}
                          </span>
                        </div>
                        <div className="deadline-when">
                          <span className={`badge badge-${info.key}`}>{info.label}</span>
                          <small>{formatDate(a.deadline)} - {info.note}</small>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="panel">
              <h2>Pending vs completed</h2>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                      {pie.map((p) => (
                        <Cell key={p.name} fill={p.fill} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          <div className="grid-2">
            <section className="panel">
              <h2>Subject-wise progress</h2>
              <ul className="subject-list">
                {stats.bySubject.map((s) => (
                  <li key={s.subject}>
                    <div className="subject-head">
                      <span>
                        <i className="dot" style={{ background: subjectColor(s.subject) }} aria-hidden="true" /> {s.subject}
                      </span>
                      <small>
                        {s.completed}/{s.total} completed, {s.pending} pending
                      </small>
                    </div>
                    <div className="bar" role="progressbar" aria-valuenow={s.percent} aria-valuemin="0" aria-valuemax="100" aria-label={`${s.subject} completion`}>
                      <div className="bar-fill" style={{ width: `${s.percent}%`, background: subjectColor(s.subject) }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="panel">
              <h2>Recently added</h2>
              <div className="stack">
                {recent.map((a) => (
                  <AssignmentCard key={a._id} assignment={a} compact />
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
