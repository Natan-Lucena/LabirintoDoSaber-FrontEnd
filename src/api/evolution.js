// Session evolution endpoints (F7). Contract: gap-e4 §B (BE4 §3.2) + gap-e5 §8.5 (activityResults)
// and §6.3 (authorName). Mobile reference: M:src/api/endpoints/evolution.ts.
//
// Rules:
// - Collection routes keep the trailing slash ("/session-evolution/").
// - Optional fields are ABSENT, never null: never send `null`, drop empty keys instead.
// - Mutations and AI calls are never retried automatically.
// - Evolution content is clinical text: never log it, never put it in a URL.
import api, { AI_TIMEOUT_MS } from "./client";

function cleanParams(params = {}) {
  const out = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") out[key] = value;
  });
  return out;
}

/**
 * GET /session-evolution/context/:sessionId -> EvolutionContext
 * { session: { id, studentId, studentName, name, startedAt, finishedAt, durationMinutes,
 *              appointmentId?, answeredCount, correctCount },
 *   plan?: { id, type: "PDI"|"PE", title },
 *   suggestedCriteria: [{ goalId, description, successCriterion?, goalStatus }],
 *   existingEvolutionId?, activityResults?: [{ taskId, title?, taskType, completed, correct, attempts, errors }] }
 * Errors: 403 UNAUTHORIZED; 404 SESSION_NOT_FOUND / STUDENT_NOT_FOUND; 409 SESSION_NOT_FINISHED.
 */
export async function getEvolutionContext(sessionId) {
  const { data } = await api.get(
    `/session-evolution/context/${encodeURIComponent(sessionId)}`
  );
  return data;
}

/**
 * GET /session-evolution/?studentId&from&to&limit -> SessionEvolutionSummary[] (sessionDate desc)
 * { id, sessionId, studentId, studentName, sessionDate, planTitle?, criteriaCount, achievedCount,
 *   excerpt, createdAt }. limit 1–100 (server default 50). No pagination.
 */
export async function listEvolutions({ studentId, from, to, limit } = {}) {
  const { data } = await api.get("/session-evolution/", {
    params: cleanParams({ studentId, from, to, limit }),
  });
  return Array.isArray(data) ? data : [];
}

/**
 * GET /session-evolution/pending?days -> PendingEvolution[] (finishedAt desc)
 * { sessionId, studentId, studentName, sessionName, finishedAt, appointmentId? }
 * days 1–90 (server default 30). Published for F2/F3/F6 shortcuts (match by appointmentId
 * for COMPLETED appointments, by studentId on the patient profile).
 */
export async function listPendingEvolutions({ days } = {}) {
  const { data } = await api.get("/session-evolution/pending", {
    params: cleanParams({ days }),
  });
  return Array.isArray(data) ? data : [];
}

/**
 * GET /session-evolution/:id -> SessionEvolution
 * { id, authorName?, sessionId, studentId, educatorId, appointmentId?, planId?, planType?, planTitle?,
 *   sessionDate, durationMinutes?, criteria: [{ id, goalId?, description, successCriterion?, attempts?,
 *   successes?, result, note? }], descriptiveRecord, nextSessionSuggestion?, goalUpdates: [{ goalId, status }],
 *   createdAt, updatedAt }
 * Errors: 403; 404 EVOLUTION_NOT_FOUND / STUDENT_NOT_FOUND.
 */
export async function getEvolution(evolutionId) {
  const { data } = await api.get(
    `/session-evolution/${encodeURIComponent(evolutionId)}`
  );
  return data;
}

/**
 * POST /session-evolution/ -> 201 SessionEvolution
 * body: { sessionId, planId?, criteria: EvolutionCriterionInput[], descriptiveRecord,
 *         nextSessionSuggestion?, goalUpdates? }  (build it with toCreatePayload in features/evolution/schema.js)
 * 409 { message: "EVOLUTION_ALREADY_EXISTS", evolutionId }: read with existingEvolutionIdFrom(err).
 */
export async function createEvolution(payload) {
  const { data } = await api.post("/session-evolution/", payload);
  return data;
}

/**
 * PUT /session-evolution/:id -> 200 SessionEvolution
 * body: { criteria?, descriptiveRecord?, nextSessionSuggestion? ("" clears), goalUpdates? }
 * `criteria` is the COMPLETE list (replaces the old one, new ids).
 */
export async function updateEvolution(evolutionId, payload) {
  const { data } = await api.put(
    `/session-evolution/${encodeURIComponent(evolutionId)}`,
    payload
  );
  return data;
}

/**
 * POST /session-evolution/next-session-suggestion (AI, persists nothing, 90 s, never auto-retried)
 * body: { sessionId, criteria?, descriptiveRecord? (≤5000) } -> { suggestion, rationale? }
 * Errors: 400; 403; 404; 409 SESSION_NOT_FINISHED; 500 AI_GENERATION_FAILED / AI_INVALID_OUTPUT.
 */
export async function generateNextSessionSuggestion(payload) {
  const { data } = await api.post(
    "/session-evolution/next-session-suggestion",
    payload,
    { timeout: AI_TIMEOUT_MS }
  );
  return data;
}

/**
 * The `evolutionId` carried by a 409 EVOLUTION_ALREADY_EXISTS on POST, or null.
 */
export function existingEvolutionIdFrom(err) {
  const res = err && err.response;
  if (!res || res.status !== 409) return null;
  const body = res.data || {};
  if (body.message !== "EVOLUTION_ALREADY_EXISTS") return null;
  return typeof body.evolutionId === "string" ? body.evolutionId : null;
}

/**
 * B6 "Sugestão da última evolução" (next-session setup): list the patient's 3 latest evolutions,
 * then read each detail in order until one has a non-empty nextSessionSuggestion.
 * Up to 4 calls (no dedicated endpoint). Resolves to { suggestion, evolutionId, sessionDate } or null.
 */
export async function getLastNextSessionSuggestion(studentId) {
  const list = await listEvolutions({ studentId, limit: 3 });
  for (const item of list) {
    const evo = await getEvolution(item.id);
    const text = evo && typeof evo.nextSessionSuggestion === "string"
      ? evo.nextSessionSuggestion.trim()
      : "";
    if (text) {
      return { suggestion: text, evolutionId: evo.id, sessionDate: evo.sessionDate };
    }
  }
  return null;
}

/**
 * GET /plan/:id (Delivery-3 plans, owned by F6; called directly here until src/api/plans.js
 * publishes it). Used by the edit screen to read current goal statuses.
 * -> Plan { id, type, status, title, goals: [{ id, order, description, successCriterion?, status, ... }], ... }
 */
export async function getPlanForEvolution(planId) {
  const { data } = await api.get(`/plan/${encodeURIComponent(planId)}`);
  return data;
}

/**
 * Patient name lookup for screens that only have the id (prontuário subtitle).
 * Uses GET /student/?status=ALL (includes archived and shared patients; gap-e5 B-1).
 */
export async function findStudentName(studentId) {
  const { data } = await api.get("/student/", { params: { status: "ALL" } });
  const list = Array.isArray(data) ? data : [];
  const found = list.find((s) => s && s.id === studentId);
  return found ? found.name : "";
}
