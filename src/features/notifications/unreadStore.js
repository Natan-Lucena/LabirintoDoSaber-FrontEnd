// Shared unread-count store for the bell and the list page (plain JS, useSyncExternalStore).
import { useSyncExternalStore } from "react";
import { getUnreadNotificationCount } from "../../api/notifications";

const THROTTLE_MS = 30000;

let state = { count: 0, status: "idle" }; // status: idle | loading | ready | error
let lastSuccessAt = 0;
let inflight = null;
let epoch = 0;
const listeners = new Set();

function emit(next) {
  state = next;
  listeners.forEach((l) => l());
}

export function subscribeUnread(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getUnreadState() {
  return state;
}

export function useUnreadState() {
  return useSyncExternalStore(subscribeUnread, getUnreadState, getUnreadState);
}

/** Fetches the count. Dedupes in-flight requests; non-forced calls are skipped within 30 s of the last success. */
export function refreshUnreadCount({ force = false } = {}) {
  if (inflight) return inflight;
  if (!force && lastSuccessAt && Date.now() - lastSuccessAt < THROTTLE_MS) return Promise.resolve();
  const myEpoch = epoch;
  if (state.status !== "ready") emit({ ...state, status: "loading" });
  inflight = getUnreadNotificationCount()
    .then((count) => {
      if (myEpoch !== epoch) return;
      lastSuccessAt = Date.now();
      emit({ count, status: "ready" });
    })
    .catch(() => {
      if (myEpoch !== epoch) return;
      emit({ ...state, status: state.count || state.status === "ready" ? "ready" : "error" });
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function setUnreadCount(count) {
  emit({ count: Math.max(0, Number(count) || 0), status: "ready" });
}

export function decrementUnread() {
  emit({ ...state, count: Math.max(0, state.count - 1) });
}

/** Marks the cached value stale so the next refresh hits the network. */
export function invalidateUnread() {
  lastSuccessAt = 0;
}

/** Clears everything (logout / user switch). */
export function resetUnread() {
  epoch += 1;
  inflight = null;
  lastSuccessAt = 0;
  emit({ count: 0, status: "idle" });
}
