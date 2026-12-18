import { useEffect, useState } from "react";
import { getHealth } from "../services/assignmentService.js";

// Polls GET /api/health, which reports the real Mongoose connection state.
// connection: "connected" | "reconnecting" | "disconnected" | "unreachable" | "checking"
export default function useDbStatus(intervalMs = 5000) {
  const [status, setStatus] = useState({ connection: "checking", message: "Checking database...", databaseName: "" });

  useEffect(() => {
    let alive = true;

    const check = async () => {
      try {
        const { data } = await getHealth();
        if (alive) setStatus({ connection: "connected", message: "Database Connected", databaseName: data.databaseName });
      } catch (err) {
        if (!alive) return;
        const data = err.response && err.response.data;
        if (data && data.connection) {
          setStatus({
            connection: data.connection,
            message: data.message || "Database unavailable",
            databaseName: data.databaseName || ""
          });
        } else {
          setStatus({
            connection: "unreachable",
            message: "Backend server not reachable",
            databaseName: ""
          });
        }
      }
    };

    check();
    const id = setInterval(check, intervalMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [intervalMs]);

  return status;
}
