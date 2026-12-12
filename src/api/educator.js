// F0-owned endpoint module: only what the session provider needs.
// Account features (profile update, change password...) belong to F1's src/api/account.js.
import api from "./client";

/**
 * GET /educator/me -> Educator { id, name, email, photoUrl?, contact?, profession?,
 *   clinic?: { id, name, role: "ADMIN" | "PROFESSIONAL" } }  (clinic absent = no team)
 * Never persist this payload (privacy rule, gap-e1-3 §0.10).
 */
export async function getMe(config) {
  const { data } = await api.get("/educator/me", config);
  return data || null;
}
