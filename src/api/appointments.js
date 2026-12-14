// Appointments ("atendimentos") and recurring series — F3 Agenda.
// Contract: gap-e1-3 §2.3 (single appointment), gap-e5 §7.2–7.4 (series),
// mobile M:src/api/endpoints/appointment.ts and appointment-series.ts (source of truth).
//
// Shapes (M:src/api/types.ts):
//   Appointment { id, educatorId, studentId, scheduledAt /* ISO UTC */, observation?: string|null,
//                 type?: string|null, durationMinutes /* always present, old = 50 */,
//                 status: "PENDING"|"COMPLETED"|"CANCELLED", notifiedAt?, createdAt, seriesId? }
//   AppointmentSeries { id, studentId, educatorId, frequency: "WEEKLY"|"BIWEEKLY",
//                 firstScheduledAt, occurrences, type?, durationMinutes, observation?, endedAt?, createdAt }
//   AppointmentSeriesDetail = AppointmentSeries & { appointments: Appointment[] }
//   SeriesResult { series, created: Appointment[],
//                 skipped: [{ appointmentId? /* PUT only */, scheduledAt, reason: "CONFLICT",
//                             conflictingAppointmentId }] }
//
// Errors are rejected as the original axios error: read them with getApiError(err)
// (`code` = body.message, `data.conflictingAppointmentId` on 409 APPOINTMENT_CONFLICT).
// Mutations are never retried automatically.
import api from "./client";

function toIsoUtc(value) {
  // PUT /appointment/:id rejects offsets ("-03:00" -> 400): always send "...Z".
  return new Date(value).toISOString();
}

/* ------------------------------------------------------------------ */
/* Single appointments                                                 */
/* ------------------------------------------------------------------ */

/** GET /appointment/ — every appointment of the educator (filter by day client-side). */
export async function listAppointments({ studentId } = {}) {
  const { data } = await api.get("/appointment/", {
    params: studentId ? { studentId } : undefined,
  });
  return Array.isArray(data) ? data : [];
}

/** GET /appointment/:id — unknown id answers `400 { message: "NOT_FOUND" }`. */
export async function getAppointment(id) {
  const { data } = await api.get(`/appointment/${encodeURIComponent(id)}`);
  return data;
}

/**
 * POST /appointment/
 * input: { studentId, scheduledAt, observation?, type? (1–50), durationMinutes? (15–240) }
 * Optional fields must be ABSENT when empty (never "" / null).
 * Errors: 409 APPOINTMENT_CONFLICT (+ conflictingAppointmentId), 409 STUDENT_ARCHIVED,
 * 403 UNAUTHORIZED, 404 STUDENT_NOT_FOUND, 400 validation.
 */
export async function createAppointment(input) {
  const body = { ...input, scheduledAt: toIsoUtc(input.scheduledAt) };
  const { data } = await api.post("/appointment/", body);
  return data;
}

/**
 * PUT /appointment/:id — send ONLY the changed fields; the student never changes.
 * input: { scheduledAt?, observation?: string|null (null clears), status?, type?, durationMinutes? }
 * Reactivate (+ optional reschedule): { status: "PENDING", scheduledAt? }.
 * Errors: 409 APPOINTMENT_CONFLICT (+id), APPOINTMENT_NOT_EDITABLE, INVALID_STATUS_TRANSITION,
 * STUDENT_ARCHIVED; 400 NOT_FOUND.
 */
export async function updateAppointment(id, input) {
  const body = { ...input };
  if (body.scheduledAt !== undefined) body.scheduledAt = toIsoUtc(body.scheduledAt);
  const { data } = await api.put(`/appointment/${encodeURIComponent(id)}`, body);
  return data;
}

/** DELETE /appointment/:id — answers plain text "OK". Only for CANCELLED appointments on the web. */
export async function deleteAppointment(id) {
  await api.delete(`/appointment/${encodeURIComponent(id)}`);
}

/* ------------------------------------------------------------------ */
/* Series (gap-e5 §7.3)                                                */
/* ------------------------------------------------------------------ */

/** GET /appointment/series/:id -> AppointmentSeriesDetail. 403 UNAUTHORIZED, 404 SERIES_NOT_FOUND. */
export async function getAppointmentSeries(seriesId) {
  const { data } = await api.get(`/appointment/series/${encodeURIComponent(seriesId)}`);
  return data;
}

/**
 * POST /appointment/series -> 201 SeriesResult.
 * input: { studentId, scheduledAt, frequency: "WEEKLY"|"BIWEEKLY", occurrences (2–26; biweekly ≤ 13),
 *          type?, durationMinutes?, observation? }
 * Errors: 400 SERIES_TOO_LONG, 409 APPOINTMENT_CONFLICT (+id; only when ALL occurrences collide),
 * 409 STUDENT_ARCHIVED, 403, 404 STUDENT_NOT_FOUND, 400 validation.
 */
export async function createAppointmentSeries(input) {
  const body = { ...input, scheduledAt: toIsoUtc(input.scheduledAt) };
  const { data } = await api.post("/appointment/series", body);
  return data;
}

/**
 * PUT /appointment/series/:id — "este e os seguintes" -> 200 SeriesResult (created = changed).
 * input: { fromAppointmentId, scheduledAt? (only the São Paulo TIME is used), durationMinutes?,
 *          type?, observation?: string|null } — at least one field besides fromAppointmentId.
 * Errors: 400 APPOINTMENT_NOT_IN_SERIES, 403, 404 SERIES_NOT_FOUND,
 * 409 APPOINTMENT_NOT_EDITABLE (also when the new time already passed). Conflicts go to `skipped`.
 */
export async function updateAppointmentSeries(seriesId, input) {
  const body = { ...input };
  if (body.scheduledAt !== undefined) body.scheduledAt = toIsoUtc(body.scheduledAt);
  const { data } = await api.put(`/appointment/series/${encodeURIComponent(seriesId)}`, body);
  return data;
}

/**
 * POST /appointment/series/:id/cancel { fromAppointmentId } -> 200 SeriesResult
 * (created = cancelled ones; series.endedAt set). Safe to repeat.
 * NOTE: published by the backend but never exercised with a real call on mobile (gap-e5 §7.3 "Pub").
 * Errors: 400 APPOINTMENT_NOT_IN_SERIES, 403, 404 SERIES_NOT_FOUND.
 */
export async function cancelAppointmentSeries(seriesId, fromAppointmentId) {
  const { data } = await api.post(
    `/appointment/series/${encodeURIComponent(seriesId)}/cancel`,
    { fromAppointmentId }
  );
  return data;
}

/* ------------------------------------------------------------------ */
/* Lookups the agenda needs from other domains (called directly, as    */
/* ROUTES_AND_SEAMS §1 allows until the owner publishes a function).   */
/* ------------------------------------------------------------------ */

/**
 * GET /student/?status=ACTIVE|ARCHIVED|ALL (gap-e5 §6.2, B-1).
 * The agenda name map uses "ALL" (archived students keep their name on past appointments);
 * the "new appointment" picker uses the default (active) list.
 * Items: Student + access ("OWNER"|"SHARED"), ownerName?, status? ("ACTIVE"|"ARCHIVED"), archivedAt?.
 * The `educators` field (if sent) is dropped — never kept (gap-e1-3 §0.10).
 */
export async function listStudentsForAgenda(status) {
  const { data } = await api.get("/student/", {
    params: status ? { status } : undefined,
  });
  const list = Array.isArray(data) ? data : (data && data.students) || [];
  return list.map(({ educators, ...student }) => student);
}

/**
 * GET /session-evolution/pending?days= (gap-e4 §B) -> PendingEvolution[]
 * { sessionId, studentId, studentName, sessionName, finishedAt, appointmentId? }.
 * Used to show "Registrar evolução" on COMPLETED appointments (match by appointmentId).
 */
export async function listPendingEvolutions({ days } = {}) {
  const { data } = await api.get("/session-evolution/pending", {
    params: days ? { days } : undefined,
  });
  return Array.isArray(data) ? data : [];
}
