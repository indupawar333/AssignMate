import { useCallback, useEffect, useRef, useState } from "react";
import Sidebar from "./components/Sidebar.jsx";
import Navbar from "./components/Navbar.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import AddAssignment from "./pages/AddAssignment.jsx";
import ManageAssignments from "./pages/ManageAssignments.jsx";
import Analytics from "./pages/Analytics.jsx";
import useDbStatus from "./hooks/useDbStatus.js";
import { getAssignments, getErrorMessage } from "./services/assignmentService.js";

const PAGES = {
  dashboard: { title: "Dashboard", subtitle: "Your deadlines at a glance" },
  add: { title: "Add Assignment", subtitle: "Saved straight to MongoDB Atlas" },
  manage: { title: "Manage Assignments", subtitle: "Search, filter, edit and complete" },
  analytics: { title: "Analytics", subtitle: "Charts built from your saved assignments" }
};

const readPage = () => {
  const id = window.location.hash.replace("#", "");
  return PAGES[id] ? id : "dashboard";
};

export default function App() {
  const [page, setPage] = useState(readPage);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const db = useDbStatus(5000);

  useEffect(() => {
    const onHash = () => setPage(readPage());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Always re-read from MongoDB Atlas (the single source of truth).
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await getAssignments();
      setAssignments(res.data.data);
      setLoadError("");
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // When Atlas comes back after an outage, reload automatically.
  useEffect(() => {
    if (db.connection === "connected" && loadError) refresh();
  }, [db.connection, loadError, refresh]);

  const notify = useCallback((type, text) => {
    clearTimeout(toastTimer.current);
    setToast({ type, text });
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);

  const pendingCount = assignments.filter((a) => a.status === "Pending").length;
  const shared = { assignments, loading, loadError, refresh, notify };

  return (
    <div className="app">
      <Sidebar page={page} pendingCount={pendingCount} />
      <div className="main">
        <Navbar title={PAGES[page].title} subtitle={PAGES[page].subtitle} db={db} onRefresh={refresh} refreshing={refreshing} />
        <main className="content">
          {page === "dashboard" && <Dashboard {...shared} />}
          {page === "add" && <AddAssignment {...shared} />}
          {page === "manage" && <ManageAssignments {...shared} />}
          {page === "analytics" && <Analytics {...shared} />}
        </main>
      </div>

      {toast && (
        <div className={`toast toast-${toast.type}`} role="status" aria-live="polite">
          {toast.text}
        </div>
      )}
    </div>
  );
}
