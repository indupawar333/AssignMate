import { useRef, useState } from "react";
import { toDateString } from "../utils/deadline.js";
import { getErrorMessage, isUncertain } from "../services/assignmentService.js";

const EMPTY = { title: "", subject: "", description: "", deadline: "", priority: "Medium", status: "Pending" };

const newRequestId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `req-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const fromAssignment = (a) => ({
  title: a.title,
  subject: a.subject,
  description: a.description || "",
  deadline: toDateString(a.deadline),
  priority: a.priority,
  status: a.status
});

/**
 * Used for both "Add" and "Edit".
 * onSubmit(values, clientRequestId) must return a promise and throw if saving failed.
 * The same clientRequestId is reused until a save succeeds, so pressing Save again after a
 * network problem can never create a duplicate document.
 */
export default function AssignmentForm({ initial, subjects = [], submitLabel, resetOnSuccess, onSubmit, onCancel }) {
  const [values, setValues] = useState(initial ? fromAssignment(initial) : EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(newRequestId());

  const change = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!values.title.trim()) return setError("Enter an assignment title.");
    if (!values.subject.trim()) return setError("Enter a subject.");
    if (!values.deadline) return setError("Choose a deadline.");

    setSaving(true);
    try {
      await onSubmit(
        { ...values, title: values.title.trim(), subject: values.subject.trim(), description: values.description.trim() },
        requestId.current
      );
      if (resetOnSuccess) {
        setValues(EMPTY);
        requestId.current = newRequestId();
      }
    } catch (err) {
      const base = getErrorMessage(err);
      setError(
        !initial && isUncertain(err)
          ? `${base} We could not confirm whether this was saved. Press "${submitLabel}" again - the same request ID is reused, so Atlas will not create a duplicate.`
          : base
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <label className="field">
        <span>Assignment title</span>
        <input name="title" value={values.title} onChange={change} maxLength={150} placeholder="e.g. Transport layer lab record" required />
      </label>

      <div className="field-row">
        <label className="field">
          <span>Subject</span>
          <input name="subject" value={values.subject} onChange={change} maxLength={80} list="subject-options" placeholder="e.g. Computer Networks" required />
          <datalist id="subject-options">
            {subjects.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>Deadline</span>
          <input type="date" name="deadline" value={values.deadline} onChange={change} required />
        </label>
      </div>

      <label className="field">
        <span>Description</span>
        <textarea name="description" value={values.description} onChange={change} maxLength={1000} rows={4} placeholder="Optional notes: what to submit, where, in what format" />
      </label>

      <div className="field-row">
        <label className="field">
          <span>Priority</span>
          <select name="priority" value={values.priority} onChange={change}>
            <option>Low</option>
            <option>Medium</option>
            <option>High</option>
          </select>
        </label>
        <label className="field">
          <span>Status</span>
          <select name="status" value={values.status} onChange={change}>
            <option>Pending</option>
            <option>Completed</option>
          </select>
        </label>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
