// Shared loading / error / empty message block.
export default function StateBox({ kind, title, text, actionLabel, onAction }) {
  return (
    <div className={`state-box state-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {actionLabel && (
        <button type="button" className="btn btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
