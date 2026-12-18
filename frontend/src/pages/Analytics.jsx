import { useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, RadialBarChart, RadialBar, PolarAngleAxis
} from "recharts";
import StateBox from "../components/StateBox.jsx";
import { computeStats } from "../utils/stats.js";

const PRIORITY_COLORS = { Low: "#94A3B8", Medium: "#D97706", High: "#B91C1C" };

export default function Analytics({ assignments, loading, loadError, refresh }) {
  const stats = useMemo(() => computeStats(assignments), [assignments]);

  if (loading) return <StateBox kind="loading" title="Loading your assignments from MongoDB Atlas..." />;
  if (loadError && assignments.length === 0) {
    return <StateBox kind="error" title="Could not load assignments" text={loadError} actionLabel="Try again" onAction={refresh} />;
  }
  if (stats.total === 0) {
    return (
      <StateBox
        kind="empty"
        title="No data to chart yet"
        text="Charts are built from the assignments stored in MongoDB Atlas. Add an assignment to see them."
        actionLabel="Add an assignment"
        onAction={() => (window.location.hash = "add")}
      />
    );
  }

  const status = [
    { name: "Pending", value: stats.pending, fill: "#D97706" },
    { name: "Completed", value: stats.completed, fill: "#0E7C7B" }
  ];
  const priority = stats.byPriority.filter((p) => p.value > 0);

  return (
    <div className="page grid-2">
      {loadError && <p className="inline-warning wide" role="alert">{loadError} Showing the last data loaded from Atlas.</p>}

      <section className="panel wide">
        <h2>Assignments by subject</h2>
        <div className="chart-box tall">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.bySubject} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="subject" tick={{ fontSize: 12 }} interval={0} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="completed" name="Completed" stackId="a" fill="#0E7C7B" />
              <Bar dataKey="pending" name="Pending" stackId="a" fill="#D97706" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="panel">
        <h2>Pending vs completed</h2>
        <div className="chart-box">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={status} dataKey="value" nameKey="name" outerRadius={88} label>
                {status.map((s) => (
                  <Cell key={s.name} fill={s.fill} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="panel">
        <h2>Priority distribution</h2>
        <div className="chart-box">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={priority} dataKey="value" nameKey="name" innerRadius={50} outerRadius={88} paddingAngle={2} label>
                {priority.map((p) => (
                  <Cell key={p.name} fill={PRIORITY_COLORS[p.name]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="panel wide">
        <h2>Completion percentage</h2>
        <div className="chart-box radial">
          <ResponsiveContainer width="100%" height="100%">
            <RadialBarChart innerRadius="72%" outerRadius="100%" data={[{ name: "Completed", value: stats.percent, fill: "#0E7C7B" }]} startAngle={90} endAngle={-270}>
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <RadialBar dataKey="value" background cornerRadius={10} />
            </RadialBarChart>
          </ResponsiveContainer>
          <div className="radial-label">
            <strong>{stats.percent}%</strong>
            <span>{stats.completed} of {stats.total} completed</span>
          </div>
        </div>
      </section>
    </div>
  );
}
