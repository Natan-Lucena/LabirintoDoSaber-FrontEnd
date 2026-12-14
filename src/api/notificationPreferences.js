// F1 endpoint module: push notification preferences (gap-e5 §10.2; mobile src/api/endpoints/push.ts).
//   NotificationPreferences = { pushEnabled: boolean,
//     kinds: { APPOINTMENTS_TODAY, EVOLUTION_PENDING, PLAN_REVIEW_DUE, SCALE_DRAFT_STALE: boolean } }
// These settings only affect push on the phone. The web must NOT call /notification/push-token.
import api from "./client";

export const NOTIFICATION_KINDS = [
  "APPOINTMENTS_TODAY",
  "EVOLUTION_PENDING",
  "PLAN_REVIEW_DUE",
  "SCALE_DRAFT_STALE",
];

/** GET /notification/preferences -> NotificationPreferences (all true when never saved). */
export async function getNotificationPreferences() {
  const { data } = await api.get("/notification/preferences");
  return data;
}

/**
 * PUT /notification/preferences partial { pushEnabled?, kinds?: partial } -> full object.
 * Unknown key -> 400.
 */
export async function updateNotificationPreferences(patch) {
  const { data } = await api.put("/notification/preferences", patch);
  return data;
}
