// F1 endpoint module: account (sign-in, register, password reset, change password, profile).
// Contracts: gap-e4 §A1/§A2, gap-e1-3 §2.1, gap-e5 §5.1 (mobile src/api/endpoints/educator*.ts).
// Never log request bodies here: they carry passwords, reset codes and invite codes.
import api, { UPLOAD_TIMEOUT_MS } from "./client";

/** POST /educator/sign-in (public) { email, password } -> { token }. 401 = wrong credentials. */
export async function signInRequest({ email, password }) {
  const { data } = await api.post(
    "/educator/sign-in",
    { email, password },
    { skipAuth: true }
  );
  return data || {};
}

/**
 * POST /educator/register (public) { name 3-100, email, password 6-100, inviteCode? 1-32 }
 * -> 200 { id, name } (no token). With inviteCode: 404 INVITE_INVALID (no account created),
 * 429 TOO_MANY_REQUESTS. 400 EDUCATOR_ALREADY_EXISTS / FAIL / validation.
 */
export async function register({ name, email, password, inviteCode }) {
  const body = { name, email, password };
  if (inviteCode) body.inviteCode = inviteCode;
  const { data } = await api.post("/educator/register", body, { skipAuth: true });
  return data || {};
}

/**
 * PUT /educator/generate-token (public) { email } -> 200 { message: "TOKEN_SENT" } always.
 * 429 TOO_MANY_REQUESTS on the 4th request for the same account within 15 min.
 */
export async function generateResetToken(email) {
  await api.put("/educator/generate-token", { email }, { skipAuth: true });
}

/**
 * POST /educator/verify-token (public) { email, token: /^\d{6}$/ } -> 200 { valid: true }.
 * Does not consume the code. 400 INVALID_TOKEN / EXPIRED_TOKEN, 429 TOO_MANY_ATTEMPTS.
 */
export async function verifyResetToken({ email, token }) {
  const { data } = await api.post(
    "/educator/verify-token",
    { email, token },
    { skipAuth: true }
  );
  return data || {};
}

/**
 * POST /educator/update-password (public) { email, token, newPassword 6-100 } -> 200 "OK"
 * (plain text, not parsed). INVALID_TOKEN, EXPIRED_TOKEN, PASSWORD_SAME_AS_OLD (code not
 * consumed), 429 TOO_MANY_ATTEMPTS.
 */
export async function resetPassword({ email, token, newPassword }) {
  await api.post(
    "/educator/update-password",
    { email, token, newPassword },
    { skipAuth: true, responseType: "text" }
  );
}

/**
 * PUT /educator/change-password (Bearer) { currentPassword >=1, newPassword 6-100 }
 * -> 200 { token } (a NEW JWT that replaces the stored one).
 * 400 INVALID_CURRENT_PASSWORD / PASSWORD_SAME_AS_OLD / validation.
 */
export async function changePassword({ currentPassword, newPassword }) {
  const { data } = await api.put("/educator/change-password", {
    currentPassword,
    newPassword,
  });
  return data || {};
}

/**
 * PUT /educator/update-educator (Bearer) { newName?, newContact?, newProfession? } (each 3-100).
 * Send only changed fields. The response (GET /educator/me shape) is ignored: callers
 * re-read the session with refresh() (privacy rule, gap-e1-3 §0.10).
 */
export async function updateEducator(changes) {
  await api.put("/educator/update-educator", changes);
}

/** PUT /educator/update-profile-picture (Bearer) multipart `photo` (<= 5 MB). */
export async function updateProfilePicture(file) {
  const form = new FormData();
  form.append("photo", file);
  await api.put("/educator/update-profile-picture", form, {
    timeout: UPLOAD_TIMEOUT_MS,
  });
}
