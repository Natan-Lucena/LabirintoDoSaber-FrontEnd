// F4 — notebooks ("Cadernos") and groups ("Grupos") endpoints (gap-e1-3 §2.7).
// Mirrors M:src/api/endpoints/content.ts, task-group-*.ts, task-notebook-*.ts.
//
// Shapes (M:src/api/types.ts):
//   TaskGroup    { id, name, tasksIds: string[], educatorId, category }
//   TaskNotebook { id, educator, tasks: string[], category, description, createdAt, taskGroupsIds: string[] }
//   GET /task-notebook/ → TaskNotebookWithGroups[] = [{ notebook: TaskNotebook, taskGroups: TaskGroup[] }]
//
// Ownership (shared library, decision 2026-10-30): GET /task-notebook/ returns the
// notebooks of ALL educators. Only the owner edits/deletes:
//   notebook.educator === me.id, group.educatorId === me.id
// Backend: 403 NOT_NOTEBOOK_OWNER / NOT_GROUP_OWNER; 404 TASK_NOTEBOOK_NOT_FOUND /
// TASK_GROUP_NOT_FOUND; GET /task-group/:id → 403 UNAUTHORIZED when not own and not
// inside one of my notebooks.
import api from "./client";

function cleanParams(params = {}) {
  const out = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    out[key] = value;
  });
  return out;
}

// ---------------------------------------------------------------- notebooks

/** GET /task-notebook/ (optional filters: id, educatorId, category, descriptionContains) */
export async function listNotebooks(params = {}, config = {}) {
  const { data } = await api.get("/task-notebook/", { ...config, params: cleanParams(params) });
  return Array.isArray(data) ? data : [];
}

/** One notebook by id, via the list filter (there is no GET /task-notebook/:id). Resolves null when absent. */
export async function getNotebook(id, config = {}) {
  const list = await listNotebooks({ id }, config);
  return list.find((entry) => entry && entry.notebook && entry.notebook.id === id) || null;
}

/** POST /task-notebook/create { description, category, tasks: string[], taskGroupsIds: string[] } */
export async function createNotebook(input) {
  const { data } = await api.post("/task-notebook/create", input);
  return data;
}

/** PUT /task-notebook/update { taskNotebookId, description?, category?, taskGroupsIds? } → 200 empty */
export async function updateNotebook(input) {
  await api.put("/task-notebook/update", input);
}

/** DELETE /task-notebook/delete/:taskNotebookId */
export async function deleteNotebook(id) {
  await api.delete(`/task-notebook/delete/${encodeURIComponent(id)}`);
}

// ---------------------------------------------------------------- groups

/** GET /task-group/list-by-educator → my TaskGroup[] */
export async function listMyGroups(config = {}) {
  const { data } = await api.get("/task-group/list-by-educator", config);
  return Array.isArray(data) ? data : [];
}

/** GET /task-group/:id → TaskGroup (own, or inside one of my notebooks); 403 UNAUTHORIZED; 404 TASK_GROUP_NOT_FOUND */
export async function getGroup(id, config = {}) {
  const { data } = await api.get(`/task-group/${encodeURIComponent(id)}`, config);
  return data;
}

/** POST /task-group/create { name, category, tasksIds? } → 200 TaskGroup */
export async function createGroup(input) {
  const { data } = await api.post("/task-group/create", input);
  return data;
}

/** PUT /task-group/update { id, name?, tasksIds?, category? } → 200 empty (mobile sends all form fields) */
export async function updateGroup(input) {
  await api.put("/task-group/update", input);
}

/** DELETE /task-group/delete/:taskGroupId */
export async function deleteGroup(id) {
  await api.delete(`/task-group/delete/${encodeURIComponent(id)}`);
}
