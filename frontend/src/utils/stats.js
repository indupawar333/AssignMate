import { getDeadlineInfo } from "./deadline.js";

// Every number on the dashboard and analytics pages is calculated here from the
// assignments that were fetched from MongoDB Atlas. Nothing is hard-coded.
export function computeStats(assignments) {
  let pending = 0;
  let completed = 0;
  let overdue = 0;
  let dueSoon = 0;
  const priority = { Low: 0, Medium: 0, High: 0 };
  const subjects = new Map();

  for (const a of assignments) {
    const info = getDeadlineInfo(a);
    if (a.status === "Completed") completed += 1;
    else pending += 1;
    if (info.key === "overdue") overdue += 1;
    if (info.key === "due-soon") dueSoon += 1;
    priority[a.priority] = (priority[a.priority] || 0) + 1;

    const key = a.subject.trim().toLowerCase();
    const entry = subjects.get(key) || { subject: a.subject.trim(), total: 0, completed: 0, pending: 0 };
    entry.total += 1;
    if (a.status === "Completed") entry.completed += 1;
    else entry.pending += 1;
    subjects.set(key, entry);
  }

  const total = assignments.length;
  const percent = total ? Math.round((completed / total) * 100) : 0;

  const bySubject = [...subjects.values()]
    .map((s) => ({ ...s, percent: Math.round((s.completed / s.total) * 100) }))
    .sort((a, b) => b.total - a.total || a.subject.localeCompare(b.subject));

  return {
    total,
    pending,
    completed,
    overdue,
    dueSoon,
    percent,
    bySubject,
    byPriority: [
      { name: "Low", value: priority.Low },
      { name: "Medium", value: priority.Medium },
      { name: "High", value: priority.High }
    ]
  };
}
