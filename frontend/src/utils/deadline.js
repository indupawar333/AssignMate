// Deadlines are stored in MongoDB as midnight UTC of the chosen calendar day.
// We compare plain "YYYY-MM-DD" strings so the day never shifts with the viewer's timezone.

const pad = (n) => String(n).padStart(2, "0");

export const todayString = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const toDateString = (iso) => String(iso).slice(0, 10);

const dayNumber = (dateString) => {
  const [y, m, d] = dateString.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};

export const daysUntil = (iso) => dayNumber(toDateString(iso)) - dayNumber(todayString());

export const formatDate = (iso) =>
  new Date(`${toDateString(iso)}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  });

// key: completed | overdue | due-soon | upcoming
export function getDeadlineInfo(assignment) {
  if (assignment.status === "Completed") {
    return { key: "completed", label: "COMPLETED", note: "Done" };
  }
  const days = daysUntil(assignment.deadline);
  if (days < 0) {
    const late = -days;
    return { key: "overdue", label: "OVERDUE", note: `${late} day${late === 1 ? "" : "s"} late` };
  }
  if (days <= 3) {
    const note = days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `Due in ${days} days`;
    return { key: "due-soon", label: "DUE SOON", note };
  }
  return { key: "upcoming", label: "UPCOMING", note: `Due in ${days} days` };
}
