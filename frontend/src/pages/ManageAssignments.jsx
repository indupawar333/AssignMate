import { useEffect, useMemo, useState } from "react";
import AssignmentCard from "../components/AssignmentCard.jsx";
import AssignmentForm from "../components/AssignmentForm.jsx";
import StateBox from "../components/StateBox.jsx";
import { updateAssignment, updateStatus, deleteAssignment, getErrorMessage } from "../services/assignmentService.js";

export default function ManageAssignments({ assignments, loading, loadError, refresh, notify }) {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("All");
  const [status, setStatus] = useState("All");
  const [priority, setPriority] = useState("All");
  const [sort, setSort] = useState("asc");
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const subjects = useMemo(() => [...new Set(assignments.map((a) => a.subject))].sort(), [assignments]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const list = assignments.filter(
      (a) =>
        (!term ||
          a.title.toLowerCase().includes(term) ||
          a.subject.toLowerCase().includes(term) ||
          (a.description || "").toLowerCase().includes(term)) &&
        (subject === "All" || a.subject === subject) &&
        (status === "All" || a.status === status) &&
        (priority === "All" || a.priority === priority)
    );
    list.sort((a, b) => (sort === "asc" ? a.deadline.localeCompare(b.deadline) : b.deadline.localeCompare(a.deadline)));
    return list;
  }, [assignments, query, subject, status, priority, sort]);

  useEffect(() => {
    if (!editing) return undefined;
    const onKey = (e) => e.key === "Escape" && setEditing(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing]);

  const run = async (id, action, successText) => {
    setBusyId(id);
    try {
      await action();
      notify("success", successText);
      await refresh();
    } catch (err) {
      notify("error", getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const toggle = (a) => {
    const next = a.status === "Completed" ? "Pending" : "Completed";
    return run(a._id, () => updateStatus(a._id, next), `Marked "${a.title}" as ${next.toLowerCase()}.`);
  };

  const remove = (a) => {
    if (!window.confirm(`Delete "${a.title}"? This removes it from MongoDB Atlas.`)) return;
    return run(a._id, () => deleteAssignment(a._id), `Deleted "${a.title}".`);
  };

  const saveEdit = async (values) => {
    await updateAssignment(editing._id, values); // throws on failure; the form shows the error
    notify("success", "Changes saved to MongoDB Atlas.");
    setEditing(null);
    await refresh();
  };

  if (loading) return <StateBox kind="loading" title="Loading your assignments from MongoDB Atlas..." />;
  if (loadError && assignments.length === 0) {
    return <StateBox kind="error" title="Could not load assignments" text={loadError} actionLabel="Try again" onAction={refresh} />;
  }

  return (
    <div className="page">
      {loadError && <p className="inline-warning" role="alert">{loadError} Showing the last data loaded from Atlas.</p>}

      <section className="filters" aria-label="Search and filters">
        <input
          type="search"
          className="search"
          placeholder="Search title, subject or description"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search assignments"
        />
        <select value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Filter by subject">
          <option value="All">All subjects</option>
          {subjects.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="All">All statuses</option>
          <option>Pending</option>
          <option>Completed</option>
        </select>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Filter by priority">
          <option value="All">All priorities</option>
          <option>Low</option>
          <option>Medium</option>
          <option>High</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by deadline">
          <option value="asc">Earliest deadline first</option>
          <option value="desc">Latest deadline first</option>
        </select>
      </section>

      <p className="muted result-count">
        Showing {visible.length} of {assignments.length} assignments
      </p>

      {assignments.length === 0 ? (
        <StateBox kind="empty" title="No assignments yet" text="Add one and it is saved to MongoDB Atlas." actionLabel="Add an assignment" onAction={() => (window.location.hash = "add")} />
      ) : visible.length === 0 ? (
        <StateBox kind="empty" title="No assignments match these filters" text="Clear the search or change a filter." />
      ) : (
        <div className="card-grid">
          {visible.map((a) => (
            <AssignmentCard key={a._id} assignment={a} busy={busyId === a._id} onToggleStatus={toggle} onEdit={setEditing} onDelete={remove} />
          ))}
        </div>
      )}

      {editing && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setEditing(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Edit assignment">
            <h2>Edit assignment</h2>
            <AssignmentForm initial={editing} subjects={subjects} submitLabel="Save changes" onSubmit={saveEdit} onCancel={() => setEditing(null)} />
          </div>
        </div>
      )}
    </div>
  );
}
