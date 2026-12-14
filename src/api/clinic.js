// F1 endpoint module: team / clinic and invites (gap-e5 §3.2, §5.1; mobile src/api/endpoints/clinic.ts).
//
// Types (M:src/api/types.ts 951-1006):
//   TeamRole     = "ADMIN" | "PROFESSIONAL"
//   Clinic       = { id, name (2-80, trimmed), createdAt }
//   ClinicMember = { educatorId, name, email, photoUrl?, profession?, role, joinedAt }
//   ClinicInvite = { id, code (8 chars A-Z/2-9 without 0 O 1 I), role, createdBy, expiresAt, shareMessage, createdAt }
//   ClinicView   = { clinic, myRole, members }   (members: ADMIN first, then by name — keep server order)
//   InvitePreview = { clinicName, role, expiresAt }
//
// Never log invite codes and never put them in a URL we build for navigation.
import api from "./client";

export const TEAM_ROLES = ["PROFESSIONAL", "ADMIN"];

/** EQ-16: uppercase, no spaces and no hyphens ("ab3k-7mpq" === "AB3K7MPQ"). */
export function normalizeInviteCode(code) {
  return String(code || "").replace(/[\s-]/g, "").toUpperCase();
}

const INVITE_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;
export const INVITE_CODE_LENGTH = 8;

/** 8 chars of A-Z and 2-9 without 0, O, 1 and I, after normalising. Check BEFORE any call. */
export function isValidInviteCode(code) {
  return INVITE_CODE_PATTERN.test(normalizeInviteCode(code));
}

/** GET /clinic/ -> ClinicView. 404 NOT_IN_CLINIC = "no team" state (not an error). */
export async function getClinic() {
  const { data } = await api.get("/clinic/");
  return data;
}

/** POST /clinic/ { name } (2-80 after trim) -> 201 ClinicView (creator = ADMIN). 409 ALREADY_IN_CLINIC. */
export async function createClinic(name) {
  const { data } = await api.post("/clinic/", { name: String(name || "").trim() });
  return data;
}

/** PUT /clinic/ { name } -> ClinicView. ADMIN only (403 FORBIDDEN_ROLE), 404 NOT_IN_CLINIC. */
export async function renameClinic(name) {
  const { data } = await api.put("/clinic/", { name: String(name || "").trim() });
  return data;
}

/** POST /clinic/invites { role } -> 201 ClinicInvite. ADMIN only; 409 TOO_MANY_INVITES (20 active). */
export async function createClinicInvite(role) {
  const { data } = await api.post("/clinic/invites", { role });
  return data;
}

/** GET /clinic/invites -> ClinicInvite[] (active only, newest first). ADMIN only. */
export async function listClinicInvites() {
  const { data } = await api.get("/clinic/invites");
  return Array.isArray(data) ? data : [];
}

/** DELETE /clinic/invites/:id -> 204 (idempotent). 404 INVITE_NOT_FOUND. ADMIN only. */
export async function revokeClinicInvite(inviteId) {
  await api.delete(`/clinic/invites/${encodeURIComponent(inviteId)}`);
}

/** PUT /clinic/members/:educatorId { role } -> ClinicView. 404 MEMBER_NOT_FOUND, 409 LAST_ADMIN. */
export async function updateClinicMemberRole(educatorId, role) {
  const { data } = await api.put(
    `/clinic/members/${encodeURIComponent(educatorId)}`,
    { role }
  );
  return data;
}

/**
 * DELETE /clinic/members/:educatorId -> 204. ADMIN removes another member; anyone leaves
 * with their own id. 403 FORBIDDEN_ROLE, 404 MEMBER_NOT_FOUND, 409 LAST_ADMIN.
 */
export async function removeClinicMember(educatorId) {
  await api.delete(`/clinic/members/${encodeURIComponent(educatorId)}`);
}

/**
 * GET /clinic/invites/preview/:code (PUBLIC) -> InvitePreview. Does not consume the invite.
 * 404 INVITE_INVALID (one code for expired/used/revoked/unknown), 429 TOO_MANY_REQUESTS
 * (10 per IP / 15 min). Request path only; the code never goes into a browser URL we build.
 */
export async function getInvitePreview(code) {
  const { data } = await api.get(
    `/clinic/invites/preview/${encodeURIComponent(normalizeInviteCode(code))}`,
    { skipAuth: true }
  );
  return data;
}

/** POST /clinic/invites/accept { code } (Bearer) -> ClinicView. 404 INVITE_INVALID, 409 ALREADY_IN_CLINIC, 429. */
export async function acceptClinicInvite(code) {
  const { data } = await api.post("/clinic/invites/accept", {
    code: normalizeInviteCode(code),
  });
  return data;
}
