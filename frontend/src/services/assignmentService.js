import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_URL = `${BASE_URL}/api/assignments`;

const http = axios.create({ timeout: 10000 });

export const getAssignments = () => http.get(API_URL);

export const getAssignment = (id) => http.get(`${API_URL}/${id}`);

// `data` may include clientRequestId so that retrying the same save can never create a duplicate.
export const addAssignment = (data) => http.post(API_URL, data);

export const updateAssignment = (id, data) => http.put(`${API_URL}/${id}`, data);

export const deleteAssignment = (id) => http.delete(`${API_URL}/${id}`);

export const updateStatus = (id, status) => http.patch(`${API_URL}/${id}/status`, { status });

export const getHealth = () => http.get(`${BASE_URL}/api/health`);

// ---- error helpers ----------------------------------------------------------
export function getErrorMessage(err) {
  if (err && err.response) {
    const data = err.response.data;
    if (data && data.message) return data.message;
    return `The request failed (HTTP ${err.response.status}).`;
  }
  if (err && err.code === "ECONNABORTED") {
    return "The server took too long to respond.";
  }
  return `Cannot reach the backend at ${BASE_URL}. Make sure it is running (cd backend, then npm start).`;
}

// True when we cannot tell whether the server applied a write (no response, timeout, or dropped DB connection).
export function isUncertain(err) {
  if (!err) return false;
  if (!err.response) return true;
  return Boolean(err.response.data && err.response.data.uncertain);
}
