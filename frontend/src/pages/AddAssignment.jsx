import { useMemo, useState } from "react";
import AssignmentForm from "../components/AssignmentForm.jsx";
import AssignmentCard from "../components/AssignmentCard.jsx";
import { addAssignment } from "../services/assignmentService.js";

export default function AddAssignment({ assignments, refresh, notify }) {
  const [lastAdded, setLastAdded] = useState(null);
  const subjects = useMemo(() => [...new Set(assignments.map((a) => a.subject))].sort(), [assignments]);

  const handleSubmit = async (values, clientRequestId) => {
    const res = await addAssignment({ ...values, clientRequestId }); // throws on failure, so no fake success
    setLastAdded(res.data.data);
    notify("success", res.data.duplicate ? "Already saved earlier. No duplicate was created." : "Assignment saved to MongoDB Atlas.");
    await refresh();
  };

  return (
    <div className="page grid-form">
      <section className="panel">
        <h2>New assignment</h2>
        <AssignmentForm subjects={subjects} submitLabel="Save assignment" resetOnSuccess onSubmit={handleSubmit} />
      </section>

      <section className="panel">
        <h2>Last saved</h2>
        {lastAdded ? (
          <>
            <AssignmentCard assignment={lastAdded} compact />
            <p className="muted">
              It is stored in MongoDB Atlas and now appears on the <a href="#dashboard">dashboard</a>.
            </p>
          </>
        ) : (
          <p className="muted">Assignments you save in this session show up here after Atlas confirms them.</p>
        )}
      </section>
    </div>
  );
}
