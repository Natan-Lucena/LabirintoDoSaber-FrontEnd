// F4 — activity bank endpoints (gap-e5 §8.2, gap-e1-3 §2.7).
// Payloads mirror the mobile source exactly:
//   M:src/api/endpoints/task-catalog.ts, task-create.ts, task-update.ts,
//   task-upload-media.ts, task-delete.ts, task-batch.ts, ai-task.ts, content.ts.
// Every call goes through the shared client (Bearer, 401 handling, timeouts).
import api, { AI_TIMEOUT_MS, UPLOAD_TIMEOUT_MS } from "./client";

export const MAX_MEDIA_SIZE_BYTES = 10 * 1024 * 1024;
export const MEDIA_TOO_LARGE_MESSAGE = "O arquivo excede o limite de 10 MB.";

/** Drops undefined / null / "" params so they never reach the query string. */
function cleanParams(params = {}) {
  const out = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    out[key] = value;
  });
  return out;
}

// ---------------------------------------------------------------- reading

/**
 * GET /task/catalog → { items: TaskSummary[], nextCursor? }
 * params: search (send only when trimmed length ≥ 2), format (INTERACTIVE|PRINTABLE),
 * type, skill, category, source (LIBRARY|EDUCATOR; absent = both), limit (1–50), cursor.
 */
export async function listTaskCatalog(params = {}, config = {}) {
  const { data } = await api.get("/task/catalog", { ...config, params: cleanParams(params) });
  return {
    items: Array.isArray(data && data.items) ? data.items : [],
    nextCursor: (data && data.nextCursor) || undefined,
  };
}

/** GET /task/skills → TaskSkill[] ({ code, label, learningTopics }) */
export async function listTaskSkills(config = {}) {
  const { data } = await api.get("/task/skills", config);
  return Array.isArray(data) ? data : [];
}

/** GET /task/recommended?studentId= → RecommendedTask[] (0–6; TaskSummary + reason) */
export async function listRecommendedTasks(studentId, config = {}) {
  const { data } = await api.get("/task/recommended", {
    ...config,
    params: cleanParams({ studentId }),
  });
  return Array.isArray(data) ? data : [];
}

/** GET /task/ — tasks the educator may use (NOT the library). Used by pickers. */
export async function listTasks(params = {}, config = {}) {
  const { data } = await api.get("/task/", { ...config, params: cleanParams(params) });
  return Array.isArray(data) ? data : [];
}

/** GET /task/:id → Task (library items include `content`); 404 TASK_NOT_FOUND. */
export async function getTask(id, config = {}) {
  const { data } = await api.get(`/task/${encodeURIComponent(id)}`, config);
  return data;
}

// ---------------------------------------------------------------- writing

/** POST /task/:id/duplicate → 201 Task (copy owned by the caller, source EDUCATOR). */
export async function duplicateTask(id) {
  const { data } = await api.post(`/task/${encodeURIComponent(id)}/duplicate`);
  return data;
}

/** DELETE /task/delete/:id → 200 "OK"; 403 LIBRARY_TASK_READ_ONLY / UNAUTHORIZED; 404 TASK_NOT_FOUND. */
export async function deleteTask(id) {
  await api.delete(`/task/delete/${encodeURIComponent(id)}`);
}

/**
 * POST /task/upload-media (multipart `file`) → url string.
 * Rejects locally (no request) when the file is over 10 MB: the error has
 * `code: "FILE_TOO_LARGE"` and `message: MEDIA_TOO_LARGE_MESSAGE`.
 */
export async function uploadTaskMedia(file) {
  if (file && typeof file.size === "number" && file.size > MAX_MEDIA_SIZE_BYTES) {
    const err = new Error(MEDIA_TOO_LARGE_MESSAGE);
    err.code = "FILE_TOO_LARGE";
    err.isFileTooLarge = true;
    throw err;
  }
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post("/task/upload-media", formData, { timeout: UPLOAD_TIMEOUT_MS });
  return data && data.url;
}

/**
 * POST /task/create (multipart) — MULTIPLE CHOICE (legacy form).
 * input: { category, prompt, alternatives: [{ text, isCorrect }], imageFile?: File, audioFile?: File }
 * `type` is derived like the mobile: with media → multipleChoiceWithMedia.
 * Returns the created Task (201 Task) or null when the server answers empty.
 */
export async function createMultipleChoiceTask(input) {
  const formData = new FormData();
  const hasMedia = Boolean(input.imageFile || input.audioFile);
  formData.append("category", input.category);
  formData.append("type", hasMedia ? "multipleChoiceWithMedia" : "multipleChoice");
  formData.append("prompt", input.prompt);
  formData.append("alternatives", JSON.stringify(input.alternatives));
  if (input.imageFile) formData.append("imageFile", input.imageFile);
  if (input.audioFile) formData.append("audioFile", input.audioFile);
  // Like the mobile createTask(): no skills/theme/tone on the multiple-choice create.
  const { data } = await api.post("/task/create", formData, { timeout: UPLOAD_TIMEOUT_MS });
  return data && typeof data === "object" && data.id ? data : null;
}

/**
 * POST /task/create (multipart) — NEW TYPES (wordBuilder, colorMatch, memoryGame, printable).
 * input: { category, type, prompt, content (object, kind === type), skills?, theme?, tone? }
 * `content` and `skills` go as JSON strings; NO alternatives, NO files (media are
 * uploaded first and their URLs live inside `content`). Mirrors createActivity().
 */
export async function createActivity(input) {
  const formData = new FormData();
  formData.append("category", input.category);
  formData.append("type", input.type);
  formData.append("prompt", input.prompt);
  formData.append("content", JSON.stringify(input.content));
  if (input.skills && input.skills.length > 0) formData.append("skills", JSON.stringify(input.skills));
  if (input.theme) formData.append("theme", input.theme);
  if (input.tone) formData.append("tone", input.tone);
  const { data } = await api.post("/task/create", formData);
  return data && typeof data === "object" && data.id ? data : null;
}

/**
 * PUT /task/update (JSON) — send `id` + ONLY the changed fields.
 * Fields: category, type (only between the two multiple-choice types), prompt,
 * alternatives [{ text, isCorrect }], imageFile / audioFile (upload-media URL, or
 * null to clear), content (whole), skills, theme, tone. Never send `type` for new types.
 * Returns the 200 Task body when present.
 */
export async function updateTask(input) {
  const { data } = await api.put("/task/update", input);
  return data && typeof data === "object" && data.id ? data : null;
}

/** POST /ai-task/generate { targetAudience, instructions, quantity, category } → { tasks } (draft, 90 s, never auto-retried). */
export async function generateAiTasks(input) {
  const { data } = await api.post("/ai-task/generate", input, { timeout: AI_TIMEOUT_MS });
  return { tasks: Array.isArray(data && data.tasks) ? data.tasks : [] };
}

/** POST /task/batch { name, category, tasks: TaskInput[] } → { taskGroup, taskIds } (creates a group). */
export async function createTasksBatch(input) {
  const { data } = await api.post("/task/batch", input);
  return data;
}
