// Plans with AI (PDI / PE) — gap-e1-3 §2.9, gap-e5 §0.2 / §9.
// Every call goes through the shared client. AI routes use AI_TIMEOUT_MS and are
// NEVER retried automatically. Errors are rejected as the original axios error:
// read them with getApiError(err) / messageFor(err, …); 409 extras such as
// `activePlanId` live in getApiError(err).data.
//
// Conventions (backend): optional plan fields are ABSENT, never null — except the
// two fields PUT /plan/:id accepts as `null` to clear (professionalNotes,
// nextReviewDate, gap-e5 §9). Date-only values are "YYYY-MM-DD" (São Paulo).
import api, { AI_TIMEOUT_MS } from "./client";

function clean(obj) {
  const out = {};
  Object.keys(obj || {}).forEach((k) => {
    if (obj[k] !== undefined && obj[k] !== "") out[k] = obj[k];
  });
  return out;
}

/** GET /plan/ — PlanSummary[] (ACTIVE first, then updatedAt desc). Filters optional. */
export async function listPlans({ studentId, status, type } = {}) {
  const { data } = await api.get("/plan/", { params: clean({ studentId, status, type }) });
  return Array.isArray(data) ? data : [];
}

/** The ACTIVE PDI of a patient, or null (gap-e1-3 §2.9: activePdi on student does not exist). */
export async function getActivePdi(studentId) {
  const list = await listPlans({ studentId, type: "PDI", status: "ACTIVE" });
  return list[0] || null;
}

/** GET /plan/:id — Plan. 403 UNAUTHORIZED, 404 PLAN_NOT_FOUND. */
export async function getPlan(id) {
  const { data } = await api.get(`/plan/${encodeURIComponent(id)}`);
  return data;
}

/**
 * POST /plan/generate — PlanDraft, does NOT persist. 90 s, no auto-retry.
 * input: { studentId, type, focus, consideredDifficulties, durationMonths? (PDI: 3|6),
 *          sessionDate? (PE), parentPlanId? (PE), includeAnamnesisTemplateId? }
 */
export async function generatePlanDraft(input, { signal } = {}) {
  const { data } = await api.post("/plan/generate", clean(input), {
    timeout: AI_TIMEOUT_MS,
    signal,
  });
  return data;
}

/**
 * POST /plan/ — 201 Plan. 409 ACTIVE_PDI_ALREADY_EXISTS carries `activePlanId`.
 * input: CreatePlanInput (source "AI" | "MANUAL").
 */
export async function createPlan(input) {
  const { data } = await api.post("/plan/", clean(input));
  return data;
}

/**
 * PUT /plan/:id — all fields optional; `goals` is the FULL list (with id = keep/update,
 * without id = create, missing = delete). `professionalNotes: null` and
 * `nextReviewDate: null` clear those fields; absent keeps them.
 */
export async function updatePlan(id, input) {
  const body = {};
  Object.keys(input || {}).forEach((k) => {
    if (input[k] !== undefined) body[k] = input[k];
  });
  const { data } = await api.put(`/plan/${encodeURIComponent(id)}`, body);
  return data;
}

/** PUT /plan/:id/goals/:goalId { status } — returns the updated Plan (progress from server). */
export async function updateGoalStatus(planId, goalId, status) {
  const { data } = await api.put(
    `/plan/${encodeURIComponent(planId)}/goals/${encodeURIComponent(goalId)}`,
    { status }
  );
  return data;
}

/** PUT /plan/:id/status { status: "COMPLETED" | "CANCELLED" } — definitive. */
export async function closePlan(id, status) {
  const { data } = await api.put(`/plan/${encodeURIComponent(id)}/status`, { status });
  return data;
}

/** POST /plan/:id/reviews { note, nextReviewDate? } — 201 PlanReview. */
export async function createPlanReview(id, { note, nextReviewDate } = {}) {
  const { data } = await api.post(
    `/plan/${encodeURIComponent(id)}/reviews`,
    clean({ note, nextReviewDate })
  );
  return data;
}

/** GET /plan/:id/reviews — PlanReview[] newest first. */
export async function listPlanReviews(id) {
  const { data } = await api.get(`/plan/${encodeURIComponent(id)}/reviews`);
  return Array.isArray(data) ? data : [];
}

/** POST /plan/:id/suggestions/generate — new PlanSuggestion[] (201) or [] (200). 90 s. */
export async function generatePlanSuggestions(planId) {
  const { data } = await api.post(
    `/plan/${encodeURIComponent(planId)}/suggestions/generate`,
    undefined,
    { timeout: AI_TIMEOUT_MS }
  );
  return Array.isArray(data) ? data : [];
}

/** GET /plan/suggestions?status= — PlanSuggestion[] newest first. */
export async function listPlanSuggestions(status) {
  const { data } = await api.get("/plan/suggestions", { params: clean({ status }) });
  return Array.isArray(data) ? data : [];
}

/** POST /plan/suggestions/:id/accept — returns the updated Plan. */
export async function acceptPlanSuggestion(id) {
  const { data } = await api.post(`/plan/suggestions/${encodeURIComponent(id)}/accept`);
  return data;
}

/** POST /plan/suggestions/:id/dismiss — returns the PlanSuggestion. */
export async function dismissPlanSuggestion(id) {
  const { data } = await api.post(`/plan/suggestions/${encodeURIComponent(id)}/dismiss`);
  return data;
}

// ---- helpers this front needs from other domains (owners' modules not published yet) ----

/** GET /student/?status= — StudentListItem[] (own + shared). ACTIVE by default. */
export async function listStudentsForPlans(status) {
  const { data } = await api.get("/student/", { params: clean({ status }) });
  return Array.isArray(data) ? data : data?.students || [];
}

/** One patient, archived included (gap-e5 §6.2: resolve via ?status=ALL like the mobile). */
export async function findStudentForPlans(studentId) {
  const list = await listStudentsForPlans("ALL");
  return list.find((s) => s.id === studentId) || null;
}

/** Anamnese templates that have a response for this patient (for "Incluir anamnese"). */
export async function listAnsweredAnamneseTemplates(studentId) {
  const [responsesRes, templatesRes] = await Promise.all([
    api.get(`/anamnese/responses/student/${encodeURIComponent(studentId)}`),
    api.get("/anamnese/templates/"),
  ]);
  const responses = Array.isArray(responsesRes.data) ? responsesRes.data : [];
  const templates = Array.isArray(templatesRes.data) ? templatesRes.data : [];
  const answered = new Set(responses.map((r) => r && r.templateId).filter(Boolean));
  return templates.filter((t) => t && answered.has(t.id));
}
