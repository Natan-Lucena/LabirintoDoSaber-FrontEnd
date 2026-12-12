// Patients ("alunos") endpoints — F2. gap-e1-3 §2.2, gap-e5 §2 (B-1, B-8), §6, §9.
// Every call goes through the shared client (Bearer, 401 handling, error normalisation).
// Privacy (gap-e1-3 §0.10): the backend may send `educators` on student payloads; it is
// stripped here and nothing from these responses is persisted in localStorage.
import api, { getApiError, UPLOAD_TIMEOUT_MS } from "./client";

const enc = encodeURIComponent;

function stripEducators(student) {
  if (!student || typeof student !== "object" || Array.isArray(student)) return student;
  const { educators, ...rest } = student;
  return rest;
}

function asList(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.students)) return data.students;
  return [];
}

/** Digits only (guardian phone, contact phone). */
export function onlyDigits(value) {
  return String(value || "").replace(/\D/g, "");
}

// ---------------------------------------------------------------- reads

/**
 * GET /student/?status=ACTIVE|ARCHIVED|ALL (default ACTIVE). Owned + shared patients
 * (`access`, `ownerName?`); the server already scopes them — never filter by educatorId.
 */
export async function listStudents(status = "ACTIVE") {
  const { data } = await api.get("/student/", { params: { status } });
  return asList(data).map(stripEducators);
}

/**
 * One patient, archived included. GET /student/:id (403 UNAUTHORIZED, 404 STUDENT_NOT_FOUND).
 * If the route itself is missing on an older backend (404/405 without the business code),
 * fall back to GET /student/?status=ALL and find by id — never to the ACTIVE list, or archived
 * patients would come back "not found" (gap-e5 §2 B-1). A miss in the fallback is reported as
 * 404 STUDENT_NOT_FOUND.
 */
export async function getStudent(studentId) {
  try {
    const { data } = await api.get(`/student/${enc(studentId)}`);
    if (data && typeof data === "object" && !Array.isArray(data) && data.id) {
      return stripEducators(data);
    }
  } catch (err) {
    const e = getApiError(err);
    const routeMissing =
      (e.status === 404 && e.code !== "STUDENT_NOT_FOUND") || e.status === 405 || e.status === 501;
    if (!routeMissing) throw err;
  }
  const list = await listStudents("ALL");
  const found = list.find((s) => String(s.id) === String(studentId));
  if (found) return found;
  const notFound = new Error("STUDENT_NOT_FOUND");
  notFound.response = { status: 404, data: { message: "STUDENT_NOT_FOUND" } };
  throw notFound;
}

/**
 * GET /student/overview?status= → PatientOverview[] (one per patient of the same list, same
 * order): { studentId, primaryStatus, activePlan?, nextAppointment?, pendings[] }.
 */
export async function listStudentOverview(status = "ACTIVE") {
  const { data } = await api.get("/student/overview", { params: { status } });
  return Array.isArray(data) ? data : [];
}

// ---------------------------------------------------------------- create / update

function appendIfDefined(form, key, value) {
  if (value !== undefined) form.append(key, value);
}

/**
 * POST /student/create (multipart). `input`: { name, age, gender, zipcode, road, housenumber,
 * phonenumber, learningTopics: string[], guardianName?, guardianPhone?, guardianRelationship?,
 * photo?: File }. learningTopics goes as a JSON string; guardian fields only when non-empty;
 * guardianPhone digits only.
 */
export async function createStudent(input) {
  const form = new FormData();
  form.append("name", String(input.name || "").trim());
  form.append("age", String(input.age));
  form.append("gender", input.gender);
  form.append("zipcode", String(input.zipcode || "").trim());
  form.append("road", String(input.road || "").trim());
  form.append("housenumber", String(input.housenumber || "").trim());
  form.append("phonenumber", String(input.phonenumber || "").trim());
  form.append("learningTopics", JSON.stringify(input.learningTopics || []));
  const gName = String(input.guardianName || "").trim();
  if (gName) form.append("guardianName", gName);
  const gPhone = onlyDigits(input.guardianPhone);
  if (gPhone) form.append("guardianPhone", gPhone);
  const gRel = String(input.guardianRelationship || "").trim();
  if (gRel) form.append("guardianRelationship", gRel);
  if (input.photo) form.append("photo", input.photo);
  const { data } = await api.post("/student/create", form, { timeout: UPLOAD_TIMEOUT_MS });
  return stripEducators(data);
}

/**
 * PUT /student/update/:id (multipart) with ONLY the fields present in `changes`.
 * - learningTopics (array) → JSON string of the full list (replaces).
 * - guardianName / guardianPhone / guardianRelationship: `null` → the text "null" (clears,
 *   gap-e5 §9); strings trimmed, phone digits only.
 * - photo: File (optional).
 * Returns the updated Student.
 */
export async function updateStudent(studentId, changes) {
  const form = new FormData();
  for (const key of ["name", "gender", "zipcode", "road", "housenumber", "phonenumber"]) {
    if (changes[key] !== undefined) form.append(key, String(changes[key]).trim());
  }
  if (changes.age !== undefined) form.append("age", String(changes.age));
  if (changes.learningTopics !== undefined) {
    form.append("learningTopics", JSON.stringify(changes.learningTopics));
  }
  for (const key of ["guardianName", "guardianRelationship"]) {
    const v = changes[key];
    if (v !== undefined) form.append(key, v === null ? "null" : String(v).trim());
  }
  if (changes.guardianPhone !== undefined) {
    form.append("guardianPhone", changes.guardianPhone === null ? "null" : onlyDigits(changes.guardianPhone));
  }
  appendIfDefined(form, "photo", changes.photo || undefined);
  const { data } = await api.put(`/student/update/${enc(studentId)}`, form, {
    timeout: changes.photo ? UPLOAD_TIMEOUT_MS : undefined,
  });
  return stripEducators(data);
}

/** POST /student/:id/documents (multipart `document`, ≤10 MB, owner only) → updated Student. */
export async function uploadStudentDocument(studentId, file) {
  const form = new FormData();
  form.append("document", file);
  const { data } = await api.post(`/student/${enc(studentId)}/documents`, form, {
    timeout: UPLOAD_TIMEOUT_MS,
  });
  return stripEducators(data);
}

// ---------------------------------------------------------------- archive / reactivate

/**
 * PUT /student/:id/status { status, cancelFutureAppointments? } → StudentListItem.
 * Never send cancelFutureAppointments on the first attempt. 409 HAS_FUTURE_APPOINTMENTS
 * carries `count` (read it with getApiError(err).data.count). 403 UNAUTHORIZED (not owner).
 */
export async function updateStudentStatus(studentId, status, { cancelFutureAppointments } = {}) {
  const body = { status };
  if (cancelFutureAppointments) body.cancelFutureAppointments = true;
  const { data } = await api.put(`/student/${enc(studentId)}/status`, body);
  return stripEducators(data);
}

// ---------------------------------------------------------------- shares

/** GET /student/:id/shares → StudentShare[] { educatorId, name, role?, sharedAt } (owner not included). */
export async function listStudentShares(studentId) {
  const { data } = await api.get(`/student/${enc(studentId)}/shares`);
  return Array.isArray(data) ? data : [];
}

/** POST /student/:id/shares { educatorId } → updated StudentShare[] (idempotent). */
export async function shareStudent(studentId, educatorId) {
  const { data } = await api.post(`/student/${enc(studentId)}/shares`, { educatorId });
  return Array.isArray(data) ? data : [];
}

/** DELETE /student/:id/shares/:educatorId → updated StudentShare[]. 404 SHARE_NOT_FOUND = treat as success + refetch. */
export async function unshareStudent(studentId, educatorId) {
  const { data } = await api.delete(`/student/${enc(studentId)}/shares/${enc(educatorId)}`);
  return Array.isArray(data) ? data : [];
}

/**
 * POST /student/assign-educator { studentId, newEducatorEmail } → Student with the new owner.
 * Owner only; deletes every share; in a clinic only to a member (400 NOT_IN_SAME_CLINIC);
 * 404 STUDENT_NOT_FOUND / NEW_EDUCATOR_NOT_FOUND; shared → 400 STUDENT_NOT_ASSIGNED_TO_CURRENT_EDUCATOR.
 */
export async function transferStudent(studentId, newEducatorEmail) {
  const { data } = await api.post("/student/assign-educator", {
    studentId,
    newEducatorEmail: String(newEducatorEmail || "").trim(),
  });
  return stripEducators(data);
}

// ---------------------------------------------------------------- other domains read here

/**
 * GET /clinic/ → ClinicView { clinic, myRole, members[] }; 404 NOT_IN_CLINIC → null.
 * (F1 owns src/api/clinic.js; read directly here until it is published.)
 */
export async function getClinicView() {
  try {
    const { data } = await api.get("/clinic/");
    return data || null;
  } catch (err) {
    const e = getApiError(err);
    if (e.status === 404 && e.code === "NOT_IN_CLINIC") return null;
    throw err;
  }
}

/** GET /appointment/ (all of the educator) — used for the "Com sessão hoje" filter. F3 owns the domain. */
export async function listMyAppointments() {
  const { data } = await api.get("/appointment/");
  return Array.isArray(data) ? data : [];
}
