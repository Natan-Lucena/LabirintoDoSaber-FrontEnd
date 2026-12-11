// Home data (F6). Calls go through the shared client; the owners' endpoint modules
// (students, appointments, evolution, content, sessions) are not published yet, so
// Home keeps its own thin readers here (ROUTES_AND_SEAMS §1 "Endpoint modules").
import api from "../../api/client";

const asArray = (data, key) => (Array.isArray(data) ? data : (data && data[key]) || []);

/** GET /student/?status=ALL — own + shared, archived included (names of past/archived appointments). */
export async function fetchAllStudents() {
  const { data } = await api.get("/student/", { params: { status: "ALL" } });
  return asArray(data, "students");
}

/** GET /appointment/ — every appointment of the educator (filtered by day on the client). */
export async function fetchAppointments() {
  const { data } = await api.get("/appointment/");
  return asArray(data, "appointments");
}

/** GET /session-evolution/pending — finished sessions without an evolution (last 30 days). */
export async function fetchPendingEvolutions() {
  const { data } = await api.get("/session-evolution/pending");
  return asArray(data, "items");
}

export async function fetchNotebooks() {
  const { data } = await api.get("/task-notebook/");
  return asArray(data, "notebooks");
}

export async function fetchTasks() {
  const { data } = await api.get("/task/");
  return asArray(data, "tasks");
}

/** GET /task-notebook-session/student/:id */
export async function fetchStudentSessions(studentId) {
  const { data } = await api.get(`/task-notebook-session/student/${encodeURIComponent(studentId)}`);
  return asArray(data, "sessions");
}
