// Session endpoints (front F5). Contract: gap-e1-3 §2.5, gap-e4 §H1, gap-e5 §8.2/§8.5.
// Mobile reference: M:src/api/endpoints/session.ts, session-report.ts, content.ts.
//
// Units (G-07 / PP-08):
//   - answer.timeToAnswer is SENT in milliseconds.
//   - report.totalTimeSession is seconds; report.average* are milliseconds and may be null.
//   - read answers[].timeToAnswerMs (fallback timeToAnswer) when listing sessions.
import api from "./client";

/** Id of a freshly started session (backend answers a TaskNotebookSession: `id`). */
export function sessionIdOf(data) {
  if (!data) return null;
  return data.id || data.sessionId || null;
}

/**
 * POST /task-notebook-session/start
 * body { studentId, name (1–100), taskNotebookId? (ONLY for notebook content), appointmentId? }
 * Errors: 404 NOTEBOOK_NOT_FOUND, 404 APPOINTMENT_NOT_FOUND, 409 STUDENT_ARCHIVED, 403 UNAUTHORIZED.
 */
export async function startSession({ studentId, name, taskNotebookId, appointmentId }) {
  const body = { studentId, name };
  if (taskNotebookId) body.taskNotebookId = taskNotebookId;
  if (appointmentId) body.appointmentId = appointmentId;
  const { data } = await api.post("/task-notebook-session/start", body);
  return data;
}

/**
 * POST /task-notebook-session/answer  (multiple choice only)
 * body { sessionId, taskId, selectedAlternativeId, timeToAnswer /* ms *\/ }
 * Errors: 400 TASK_NOT_IN_NOTEBOOK, TASK_ALREADY_ANSWERED, USE_ACTIVITY_RESULT_ROUTE, PRINTABLE_NOT_PLAYABLE.
 */
export async function answerSession({ sessionId, taskId, selectedAlternativeId, timeToAnswerMs }) {
  const { data } = await api.post("/task-notebook-session/answer", {
    sessionId,
    taskId,
    selectedAlternativeId,
    timeToAnswer: Math.max(0, Math.floor(Number(timeToAnswerMs) || 0)),
  });
  return data;
}

/**
 * POST /task-notebook-session/activity-result  (wordBuilder / colorMatch / memoryGame)
 * body { sessionId, taskId, completed, correct, attempts 1–50, errors 0–50, durationMs 0–3 600 000 }
 * 201 ActivityResult. 409 RESULT_ALREADY_EXISTS (+resultId) = success. Never auto-retried.
 */
export async function submitActivityResult({ sessionId, taskId, completed, correct, attempts, errors, durationMs }) {
  const { data } = await api.post("/task-notebook-session/activity-result", {
    sessionId,
    taskId,
    completed,
    correct,
    attempts,
    errors,
    durationMs,
  });
  return data;
}

/** POST /task-notebook-session/finish { sessionId }. 409 SESSION_ALREADY_FINISHED. */
export async function finishSession(sessionId) {
  const { data } = await api.post("/task-notebook-session/finish", { sessionId });
  return data;
}

/**
 * POST /task-notebook-session/observation { sessionId, observation (>= 1 char) } — only after finish.
 * Since delivery 4 the evolution's descriptiveRecord is copied into the observation by the server,
 * so the session flow no longer calls this (kept for completeness).
 */
export async function addSessionObservation(sessionId, observation) {
  const { data } = await api.post("/task-notebook-session/observation", { sessionId, observation });
  return data;
}

/** GET /task-notebook-session/student/:studentId -> TaskNotebookSession[] (with answers, activityResults, evolutionId?). */
export async function listSessionsByStudent(studentId) {
  const { data } = await api.get(`/task-notebook-session/student/${studentId}`);
  return Array.isArray(data) ? data : [];
}

/** First session without finishedAt (open session), or null. */
export function findOpenSession(sessions) {
  return (sessions || []).find((s) => s && !s.finishedAt) || null;
}

/**
 * GET /task-notebook-session/report/:sessionId -> SessionReport
 * { sessionId, sessionName, totalTimeSession (s), totalQuestions, averageTimePerQuestion|averageCorrectTime|
 *   averageIncorrectTime (ms|null), percentageByCategory, percentageByType (0–100|null), observation|null,
 *   evolutionId?, activitySummary? { total, completed, correct }, activityResults? ActivityResult[] }
 */
export async function getSessionReport(sessionId) {
  const { data } = await api.get(`/task-notebook-session/report/${sessionId}`);
  return data;
}

// ---- Content reads used by the session flow (F4 owns src/api/tasks.js / content.js; until those are
// ---- published the session flow calls the client directly here). ----

/** GET /task/:id -> Task (404 TASK_NOT_FOUND). Use this, not GET /task/ + find (library tasks are not listed). */
export async function getTask(taskId) {
  const { data } = await api.get(`/task/${taskId}`);
  return data;
}

/** Loads tasks by id, in order. Missing ones (404/403) are dropped; other failures reject. */
export async function getTasksByIds(ids) {
  const results = await Promise.all(
    (ids || []).map((id) =>
      getTask(id).catch((err) => {
        const status = err && err.response && err.response.status;
        if (status === 404 || status === 403) return null;
        throw err;
      })
    )
  );
  return results.filter(Boolean).map(normalizeTask);
}

/** GET /task/ -> Task[] (only tasks the educator may use; no library items). */
export async function listTasks() {
  const { data } = await api.get("/task/");
  return Array.isArray(data) ? data : [];
}

/** GET /task-notebook/ -> { notebook: TaskNotebook, taskGroups: TaskGroup[] }[] */
export async function listNotebooks() {
  const { data } = await api.get("/task-notebook/");
  return Array.isArray(data) ? data : [];
}

/** GET /task-group/list-by-educator -> TaskGroup[] */
export async function listGroups() {
  const { data } = await api.get("/task-group/list-by-educator");
  return Array.isArray(data) ? data : [];
}

/** GET /student/ (active, owned + shared). */
export async function listStudents() {
  const { data } = await api.get("/student/");
  return Array.isArray(data) ? data : [];
}

/** GET /student/:id -> StudentListItem (404 STUDENT_NOT_FOUND, 403 UNAUTHORIZED). */
export async function getStudent(studentId) {
  const { data } = await api.get(`/student/${studentId}`);
  return data;
}

// ---- Pure helpers ----

/** printable never goes into a session (gap-e5 §2 B-3). */
export function isPrintableTask(task) {
  return !!task && (task.type === "printable" || task.format === "PRINTABLE");
}

/** Id + alternatives normalised the way the legacy player expects. */
export function normalizeTask(task) {
  if (!task) return task;
  const alternatives = (task.alternatives || task.options || []).map((opt, index) => ({
    ...opt,
    id: opt.id || opt._id || String(index),
    text: opt.text || opt.label || "Opção",
  }));
  return { ...task, id: task.id || task._id, alternatives };
}

/**
 * Task order of a notebook (gap-e1-3 §2.5, M:src/features/sessions/player/sessionTasks.ts):
 * notebook.tasks, then each group's tasksIds in notebook.taskGroupsIds order (groups missing from
 * taskGroups are ignored), then the remaining taskGroups; duplicates keep their first position.
 */
export function notebookTaskIds(item) {
  if (!item) return [];
  const notebook = item.notebook || item;
  const groups = Array.isArray(item.taskGroups) ? item.taskGroups : [];
  const byId = new Map(groups.map((g) => [g.id || g._id, g]));
  const listed = (notebook.taskGroupsIds || []).map((id) => byId.get(id)).filter(Boolean);
  const unlisted = groups.filter((g) => !listed.includes(g));
  const idOf = (t) => (t && typeof t === "object" ? t.id || t._id : t);
  const ids = [
    ...(notebook.tasks || []).map(idOf),
    ...[...listed, ...unlisted].flatMap((g) => (g.tasksIds || g.tasks || []).map(idOf)),
  ].filter(Boolean);
  return [...new Set(ids)];
}

/** Task ids already done in a session: answered (multiple choice) or with an activity result (games). */
export function doneTaskIds(session) {
  const done = new Set();
  if (!session) return done;
  (session.answers || []).forEach((a) => a && a.taskId && done.add(a.taskId));
  (session.activityResults || []).forEach((r) => r && r.taskId && done.add(r.taskId));
  return done;
}
