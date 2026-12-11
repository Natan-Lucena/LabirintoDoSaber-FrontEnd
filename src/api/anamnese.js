// Anamnese endpoints (F7): templates, responses and the AI summary.
// Contract: gap-e1-3 §2.6 (responses, PUT edit), §0.3-0.4 (403 for another educator, codes in `message`),
// gap-e4 §D1 (summary), gap-e5 B-12 (POST/PUT return summary + summaryOutdated).
// Mobile reference: M:src/api/endpoints/anamnese-responses.ts.
//
// AnamneseResponse: { id, templateId, educatorId, studentId, answers: AnamneseAnswer[], answeredAt,
//   updatedAt?, summary?: { text, generatedAt }, summaryOutdated?: boolean (missing = false) }
// AnamneseAnswer: { questionId, questionType, textValue? | selectedOptionId? | selectedOptionIds? | fileUrl? }
//
// Answers are clinical data: never log them, never put them in a URL.
import api, { AI_TIMEOUT_MS, UPLOAD_TIMEOUT_MS } from "./client";

export const ANAMNESE_FILE_MAX_BYTES = 10 * 1024 * 1024;

// ---- templates ----

/** GET /anamnese/templates/ -> AnamneseTemplate[] */
export async function listAnamneseTemplates() {
  const { data } = await api.get("/anamnese/templates/");
  return Array.isArray(data) ? data : [];
}

/** GET /anamnese/templates/:id -> AnamneseTemplate. 403 UNAUTHORIZED (another educator), 404. */
export async function getAnamneseTemplate(templateId) {
  const { data } = await api.get(`/anamnese/templates/${encodeURIComponent(templateId)}`);
  return data;
}

/** POST /anamnese/templates/ { title, description?, questions } */
export async function createAnamneseTemplate(payload) {
  const { data } = await api.post("/anamnese/templates/", payload);
  return data;
}

/** PUT /anamnese/templates/:id. 400 TEMPLATE_HAS_RESPONSES, 403 UNAUTHORIZED. */
export async function updateAnamneseTemplate(templateId, payload) {
  const { data } = await api.put(
    `/anamnese/templates/${encodeURIComponent(templateId)}`,
    payload
  );
  return data;
}

/** DELETE /anamnese/templates/:id. 400 TEMPLATE_HAS_RESPONSES, 403 UNAUTHORIZED. */
export async function deleteAnamneseTemplate(templateId) {
  const { data } = await api.delete(`/anamnese/templates/${encodeURIComponent(templateId)}`);
  return data;
}

// ---- responses ----

/** GET /anamnese/responses/student/:studentId -> AnamneseResponse[] (full answers + summary fields). */
export async function listAnamneseResponsesByStudent(studentId) {
  const { data } = await api.get(
    `/anamnese/responses/student/${encodeURIComponent(studentId)}`
  );
  return Array.isArray(data) ? data : [];
}

/** GET /anamnese/responses/:id -> AnamneseResponse. 403 UNAUTHORIZED; 404 RESPONSE_NOT_FOUND. */
export async function getAnamneseResponse(responseId) {
  const { data } = await api.get(`/anamnese/responses/${encodeURIComponent(responseId)}`);
  return data;
}

/** POST /anamnese/templates/:templateId/responses { studentId, answers } -> AnamneseResponse (create). */
export async function createAnamneseResponse(templateId, { studentId, answers }) {
  const { data } = await api.post(
    `/anamnese/templates/${encodeURIComponent(templateId)}/responses`,
    { studentId, answers }
  );
  return data;
}

/**
 * PUT /anamnese/responses/:responseId { answers } -> AnamneseResponse (edit).
 * `answers` is the FULL list (same validation as create). Answerer only (403).
 * Keeps answeredAt, sets updatedAt; marks an existing summary as outdated.
 */
export async function updateAnamneseResponse(responseId, { answers }) {
  const { data } = await api.put(
    `/anamnese/responses/${encodeURIComponent(responseId)}`,
    { answers }
  );
  return data;
}

/** POST /anamnese/responses/upload-file (multipart `file`, ≤ 10 MB) -> { url } */
export async function uploadAnamneseFile(file) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post("/anamnese/responses/upload-file", form, {
    timeout: UPLOAD_TIMEOUT_MS,
  });
  return data;
}

/**
 * POST /anamnese/responses/:responseId/summary (AI, no body, 90 s, never auto-retried)
 * -> AnamneseResponse with summary and summaryOutdated: false.
 * Errors: 400 NO_ANSWERS_TO_SUMMARIZE; 403; 404 RESPONSE_NOT_FOUND / TEMPLATE_NOT_FOUND /
 * STUDENT_NOT_FOUND; 500 AI_GENERATION_FAILED / AI_INVALID_OUTPUT.
 */
export async function generateAnamneseSummary(responseId) {
  const { data } = await api.post(
    `/anamnese/responses/${encodeURIComponent(responseId)}/summary`,
    undefined,
    { timeout: AI_TIMEOUT_MS }
  );
  return data;
}

/** Most recent response by answeredAt (D1 default choice), or null. */
export function mostRecentResponse(responses) {
  if (!Array.isArray(responses) || responses.length === 0) return null;
  return [...responses].sort(
    (a, b) => new Date(b.answeredAt || 0).getTime() - new Date(a.answeredAt || 0).getTime()
  )[0];
}
