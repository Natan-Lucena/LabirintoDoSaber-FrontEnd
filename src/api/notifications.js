// In-app notifications (gap-e4 §F1, BE4 §3.7; M:src/api/endpoints/notifications.ts). No push on the web.
//
//   AppNotification { id, kind: "APPOINTMENTS_TODAY"|"EVOLUTION_PENDING"|"PLAN_REVIEW_DUE"|"SCALE_DRAFT_STALE",
//                     title (≤80), body (≤200, patient FIRST name only),
//                     target?: { type: "AGENDA_DAY"|"SESSION"|"PLAN"|"SCALE_APPLICATION",
//                                id /* AGENDA_DAY: "YYYY-MM-DD"; others: resource UUID */ },
//                     createdAt, readAt? }
//   NotificationsPage { items: AppNotification[], nextCursor? }
//
// A page may hold fewer than `limit` items, or be EMPTY with a nextCursor: keep fetching while nextCursor exists.
import api from "./client";

/** GET /notification/?unreadOnly&limit(1–50, default 20)&cursor → { items, nextCursor? } (createdAt desc). 400 INVALID_CURSOR. */
export async function listNotifications({ unreadOnly, limit, cursor } = {}) {
  const params = {};
  if (unreadOnly !== undefined) params.unreadOnly = String(!!unreadOnly);
  if (limit) params.limit = limit;
  if (cursor) params.cursor = cursor;
  const { data } = await api.get("/notification/", { params });
  return {
    items: data && Array.isArray(data.items) ? data.items : [],
    nextCursor: (data && data.nextCursor) || undefined,
  };
}

/** GET /notification/unread-count → number. */
export async function getUnreadNotificationCount() {
  const { data } = await api.get("/notification/unread-count");
  const n = Number(data && data.count);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** POST /notification/:id/read → AppNotification (idempotent, keeps the first readAt). 403 UNAUTHORIZED; 404 NOTIFICATION_NOT_FOUND. */
export async function markNotificationRead(id) {
  const { data } = await api.post(`/notification/${encodeURIComponent(id)}/read`);
  return data;
}

/** POST /notification/read-all → updated count (may exceed what the list shows). */
export async function markAllNotificationsRead() {
  const { data } = await api.post("/notification/read-all");
  return Number((data && data.updated) || 0);
}
