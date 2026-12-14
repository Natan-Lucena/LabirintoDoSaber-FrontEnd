// Scales and assessments (gap-e4 §C, BE4 §3.3–3.4). Mirrors M:src/api/endpoints/scales.ts.
//
// Rules the screens rely on:
// - Never compute score or band on the client: always show the server `score`.
// - Never hard-code a scale code/id: the UI is generic over the template the API returns.
// - Answers are clinical data: never put them in URLs, logs or toasts.
//
// Types (verbatim from the contract, M:src/api/types.ts:605-768):
//   ScaleTemplateSummary { id, code, version, name, description, respondent, ageRange?, estimatedMinutes, itemCount }
//   ScaleTemplate { id, code, version, name, description, instructions, respondent, ageRange?, estimatedMinutes,
//                   options: {value,label}[] (2–7, server order), items: {id, order, text, subscaleCode?}[],
//                   subscales: {code,name}[], scoring: { method: "SUM"|"MEAN", bands: {subscaleCode?,min,max,label,severity}[] },
//                   disclaimer, reference, active }
//   ScaleApplication { id, templateId, templateCode, templateVersion, templateName, studentId, studentName, educatorId,
//                      appointmentId?, status: "DRAFT"|"COMPLETED", answers: {itemId,value}[], score: ScaleScore,
//                      insight?: { text, generatedAt, preliminary }, disclaimer, startedAt, updatedAt, completedAt? }
//   ScaleApplicationSummary = ScaleApplication without `answers`
//   ScaleScore { partial, answered, total, value, max, band?: {label, severity}, subscales: ScaleSubscaleScore[] }
//   ScaleSubscaleScore { code, name, answered, total, value, max, band? }
import api, { AI_TIMEOUT_MS, getApiError } from "./client";

/** GET /scale-template/ → ScaleTemplateSummary[] (latest version of each ACTIVE scale, by name). */
export async function listScaleTemplates() {
  const { data } = await api.get("/scale-template/");
  return Array.isArray(data) ? data : [];
}

/** GET /scale-template/:id → ScaleTemplate (also old/inactive versions). 404 SCALE_NOT_FOUND. */
export async function getScaleTemplate(id) {
  const { data } = await api.get(`/scale-template/${encodeURIComponent(id)}`);
  return data;
}

/**
 * GET /scale-application/?studentId&status&limit → ScaleApplicationSummary[] (updatedAt desc).
 * No cursor. limit 1–100 (server default 50).
 */
export async function listScaleApplications({ studentId, status, limit } = {}) {
  const { data } = await api.get("/scale-application/", {
    params: { studentId: studentId || undefined, status: status || undefined, limit: limit || undefined },
  });
  return Array.isArray(data) ? data : [];
}

/** GET /scale-application/:id → ScaleApplication. 404 APPLICATION_NOT_FOUND / STUDENT_NOT_FOUND / SCALE_NOT_FOUND. */
export async function getScaleApplication(id) {
  const { data } = await api.get(`/scale-application/${encodeURIComponent(id)}`);
  return data;
}

/**
 * POST /scale-application/ { studentId, templateId, appointmentId? } → 201 ScaleApplication (DRAFT, answers []).
 * 409 { message: "DRAFT_ALREADY_EXISTS", applicationId } → use draftIdFromError(err) and resume it.
 * 409 SCALE_INACTIVE, 409 STUDENT_ARCHIVED, 400 INVALID_APPOINTMENT, 403, 404 STUDENT_NOT_FOUND / SCALE_NOT_FOUND.
 */
export async function createScaleApplication({ studentId, templateId, appointmentId }) {
  const body = { studentId, templateId };
  if (appointmentId) body.appointmentId = appointmentId;
  const { data } = await api.post("/scale-application/", body);
  return data;
}

/** The existing draft id carried by a 409 DRAFT_ALREADY_EXISTS, else null. */
export function draftIdFromError(err) {
  const e = getApiError(err);
  if (e.status === 409 && e.code === "DRAFT_ALREADY_EXISTS" && e.data && typeof e.data.applicationId === "string") {
    return e.data.applicationId;
  }
  return null;
}

/**
 * PUT /scale-application/:id/answers { answers: [{ itemId, value }] } (1–200, upsert by itemId, idempotent)
 * → 200 ScaleApplication with the score recomputed.
 * 400 ITEM_NOT_IN_SCALE / INVALID_ANSWER_VALUE (nothing saved); 409 APPLICATION_NOT_EDITABLE.
 */
export async function saveScaleAnswers(id, answers) {
  const { data } = await api.put(`/scale-application/${encodeURIComponent(id)}/answers`, { answers });
  return data;
}

/**
 * POST /scale-application/:id/complete (no body) → 200 ScaleApplication (COMPLETED, completedAt).
 * 400 { message: "SCALE_INCOMPLETE", missingItemIds } → missingItemIdsFromError(err); 409 APPLICATION_NOT_EDITABLE.
 */
export async function completeScaleApplication(id) {
  const { data } = await api.post(`/scale-application/${encodeURIComponent(id)}/complete`);
  return data;
}

/** missingItemIds of a 400 SCALE_INCOMPLETE, else null. */
export function missingItemIdsFromError(err) {
  const e = getApiError(err);
  if (e.status === 400 && e.code === "SCALE_INCOMPLETE") {
    const ids = e.data && Array.isArray(e.data.missingItemIds) ? e.data.missingItemIds : [];
    return ids.filter((x) => typeof x === "string");
  }
  return null;
}

/**
 * POST /scale-application/:id/insight (AI, no body, 90 s, never auto-retried) → 200 ScaleApplication with `insight`.
 * Works in DRAFT (preliminary: true) and COMPLETED; regenerating replaces it.
 * 400 NO_ANSWERS_YET; 500 AI_GENERATION_FAILED / AI_INVALID_OUTPUT.
 */
export async function generateScaleInsight(id) {
  const { data } = await api.post(`/scale-application/${encodeURIComponent(id)}/insight`, undefined, {
    timeout: AI_TIMEOUT_MS,
  });
  return data;
}

/**
 * GET /anamnese/responses/student/:studentId → AnamneseResponse[] ({ id, templateId, studentId, answeredAt, answers… }).
 * Used by the patient "Avaliações" tab (latest by answeredAt → "Ver síntese"). Local copy until F7's
 * src/api/anamnese.js publishes it (reported to the orchestrator).
 */
export async function listAnamneseResponsesForStudent(studentId) {
  const { data } = await api.get(`/anamnese/responses/student/${encodeURIComponent(studentId)}`);
  return Array.isArray(data) ? data : [];
}

/** DELETE /scale-application/:id → 204. Only drafts (409 APPLICATION_NOT_EDITABLE otherwise). */
export async function deleteScaleApplication(id) {
  await api.delete(`/scale-application/${encodeURIComponent(id)}`);
}
