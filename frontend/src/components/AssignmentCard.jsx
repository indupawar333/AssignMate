import { getDeadlineInfo, formatDate } from "../utils/deadline.js";
import { subjectColor } from "../utils/subjectColor.js";

export default function AssignmentCard({ assignment, compact, busy, onToggleStatus, onEdit, onDelete }) {
  const info = getDeadlineInfo(assignment);
  const done = assignment.status === "Completed";

  return (
    <article className={`card card-${info.key}`}>
      <div className="card-top">
        <span className="subject">
          <i className="dot" style={{ background: subjectColor(assignment.subject) }} aria-hidden="true" />
          {assignment.subject}
        </span>
        <span className={`badge badge-${info.key}`}>{info.label}</span>
      </div>

      <h3 className={done ? "card-title is-done" : "card-title"}>{assignment.title}</h3>
      {!compact && assignment.description && <p className="card-desc">{assignment.description}</p>}

      <div className="card-meta">
        <span>{formatDate(assignment.deadline)}</span>
        <span className="note">{info.note}</span>
        <span className={`prio prio-${assignment.priority.toLowerCase()}`}>{assignment.priority} priority</span>
      </div>

      {!compact && (
        <div className="card-actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onToggleStatus(assignment)}>
            {done ? "Mark pending" : "Mark completed"}
          </button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => onEdit(assignment)}>
            Edit
          </button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => onDelete(assignment)}>
            Delete
          </button>
        </div>
      )}
    </article>
  );
}
