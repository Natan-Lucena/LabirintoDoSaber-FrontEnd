// Framework-free session storage. Single place that reads/writes the auth keys.
//
// localStorage keys kept for compatibility with the existing pages:
//   authToken  - the JWT (every legacy page reads it directly)
//   userId     - JWT `id` (patients, mainReport filter by it)
// App keys wiped on logout (gap-e1-3 §2.1): anamnese_template_<studentId>, sessionBnW.
import axios from "axios";
import { jwtDecode } from "jwt-decode";

export const TOKEN_KEY = "authToken";
export const USER_ID_KEY = "userId";
const APP_KEY_PREFIXES = ["anamnese_template_"];
const APP_KEYS = ["sessionBnW"];

const listeners = new Set();
let unauthorizedHandler = null;
let handlingUnauthorized = false;

function safeGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function getToken() {
  const t = safeGet(TOKEN_KEY);
  return t && t !== "null" && t !== "undefined" ? t : null;
}

export function getUserId() {
  return safeGet(USER_ID_KEY);
}

export function decodeToken(token) {
  try {
    return jwtDecode(token);
  } catch {
    return null;
  }
}

/** True when the JWT cannot be decoded or its `exp` is in the past. */
export function isTokenExpired(token) {
  if (!token) return true;
  const payload = decodeToken(token);
  if (!payload) return true;
  if (typeof payload.exp !== "number") return false;
  return payload.exp * 1000 <= Date.now();
}

function notify() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      /* listener errors must not break the store */
    }
  });
}

/** Subscribe to token changes made through this module. Returns unsubscribe. */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Keep the global axios default header (used by legacy pages) in sync. */
export function syncAxiosDefaults(token = getToken()) {
  if (token) {
    axios.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete axios.defaults.headers.common.Authorization;
  }
}

/**
 * Store a token after sign-in, invite auto sign-in, or change-password (the new JWT
 * replaces the old one). Writes authToken + userId exactly as the legacy Login does.
 */
export function setToken(token) {
  if (!token) return;
  window.localStorage.setItem(TOKEN_KEY, token);
  const payload = decodeToken(token);
  if (payload && payload.id) window.localStorage.setItem(USER_ID_KEY, payload.id);
  syncAxiosDefaults(token);
  handlingUnauthorized = false;
  notify();
}

/** Remove the token, the userId and every app key; reset the axios header. */
export function clearSession() {
  try {
    const ls = window.localStorage;
    ls.removeItem(TOKEN_KEY);
    ls.removeItem(USER_ID_KEY);
    APP_KEYS.forEach((k) => ls.removeItem(k));
    const keys = [];
    for (let i = 0; i < ls.length; i += 1) keys.push(ls.key(i));
    keys
      .filter((k) => k && APP_KEY_PREFIXES.some((p) => k.startsWith(p)))
      .forEach((k) => ls.removeItem(k));
  } catch {
    /* storage unavailable: nothing to clear */
  }
  syncAxiosDefaults(null);
  notify();
}

/** The SessionProvider registers a router-aware handler here. */
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

/**
 * Session expired (any 401 from an authenticated call, or an expired JWT).
 * Clears the session once and sends the user to the login with the
 * SESSION_EXPIRED notice. Re-entrant calls are ignored until the next setToken().
 */
export function handleUnauthorized() {
  if (handlingUnauthorized) return;
  handlingUnauthorized = true;
  clearSession();
  if (unauthorizedHandler) {
    unauthorizedHandler({ notice: "SESSION_EXPIRED" });
  } else if (window.location.pathname !== "/") {
    window.location.assign("/");
  }
  // Allow a later, unrelated expiry (e.g. after a new login in another tab).
  window.setTimeout(() => {
    handlingUnauthorized = false;
  }, 1500);
}
