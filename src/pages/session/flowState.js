// Session flow state helpers (front F5). See FLOW_CONTRACT.md in this folder.
//
// Router state travels between steps; the RUNNING session (after /start) is also kept in
// localStorage so the player survives a reload and can be resumed ("Retomar").
// Only ids and the session name are stored — never the student object or clinical text
// (gap-e1-3 §0.10). The entry is per educator and is cleared when the session is finished.
import { getUserId } from "../../auth/sessionStore";

const VERSION = 1;
const keyFor = (userId) => `labirinto.sessionFlow.${userId || "anon"}`;

/**
 * Normalises what callers may send into the flow:
 *   { studentId? | patientId? | student?: { id, name, photoUrl? }, appointmentId?, sessionName? }
 * Returns { studentId, appointmentId, student, sessionName }.
 */
export function readFlowState(state) {
  const s = state && typeof state === "object" ? state : {};
  const student = s.student && typeof s.student === "object" && s.student.id ? s.student : null;
  const studentId = s.studentId || s.patientId || (student && student.id) || null;
  return {
    studentId,
    // The appointment link only holds for that appointment's own student.
    appointmentId: studentId ? s.appointmentId || null : null,
    student: student && student.id === studentId ? pickStudent(student) : null,
    sessionName: typeof s.sessionName === "string" ? s.sessionName : "",
  };
}

/** Only what the flow displays (name/photo/age) — keeps router state small and non-clinical. */
export function pickStudent(student) {
  if (!student) return null;
  return {
    id: student.id,
    name: student.name,
    photoUrl: student.photoUrl || undefined,
    age: student.age,
  };
}

/** Router state forwarded between the setup steps. */
export function flowStateOut({ studentId, appointmentId, student, sessionName }) {
  const out = { studentId };
  if (appointmentId) out.appointmentId = appointmentId;
  if (student) out.student = pickStudent(student);
  if (sessionName) out.sessionName = sessionName;
  return out;
}

/** Session name rule of POST /start: 1–100 characters after trimming. */
export const SESSION_NAME_MAX = 100;
export const SESSION_NAME_ERROR = "Informe um nome com 1 a 100 caracteres.";
export function isValidSessionName(name) {
  const t = String(name || "").trim();
  return t.length >= 1 && t.length <= SESSION_NAME_MAX;
}

// ---- running session persistence ----

/**
 * flow = { sessionId, studentId, sessionName, appointmentId?, content: { kind: "notebook"|"group"|"task",
 *          id, name }, taskIds: string[] }
 */
export function saveRunningFlow(flow) {
  if (!flow || !flow.sessionId) return;
  try {
    const entry = {
      v: VERSION,
      sessionId: flow.sessionId,
      studentId: flow.studentId || null,
      sessionName: flow.sessionName || "",
      appointmentId: flow.appointmentId || null,
      content: flow.content || null,
      taskIds: Array.isArray(flow.taskIds) ? flow.taskIds : [],
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(keyFor(getUserId()), JSON.stringify(entry));
  } catch (e) {
    /* storage full or blocked: resume falls back to the server */
  }
}

export function loadRunningFlow() {
  try {
    const raw = localStorage.getItem(keyFor(getUserId()));
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry || entry.v !== VERSION || !entry.sessionId) return null;
    return entry;
  } catch (e) {
    return null;
  }
}

/** Clears the stored flow (only when it is this session, if an id is given). */
export function clearRunningFlow(sessionId) {
  try {
    const current = loadRunningFlow();
    if (sessionId && current && current.sessionId !== sessionId) return;
    localStorage.removeItem(keyFor(getUserId()));
  } catch (e) {
    /* ignore */
  }
}

/** The stored flow for this open server session, if this browser started it. */
export function localFlowFor(session) {
  const flow = loadRunningFlow();
  return flow && session && flow.sessionId === session.id ? flow : null;
}
