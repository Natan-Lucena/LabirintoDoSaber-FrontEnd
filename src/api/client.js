// The single axios instance for all NEW code (gap-e4 §2, gap-e1-3 §0.4-0.6).
//
//   import api, { getApiError, AI_TIMEOUT_MS } from "../api/client";
//   const { data } = await api.get("/session-evolution/", { params: { studentId } });
//   api.post("/plan/generate", body, { timeout: AI_TIMEOUT_MS });   // AI: 90 s, never auto-retry
//
// - baseURL = REACT_APP_API_BASE_URL; paths are bare (no /v1); keep the trailing
//   slash on collection routes exactly as the specs write them.
// - Authorization: Bearer <localStorage.authToken>, read on EVERY request (the token
//   changes after login / change-password).
// - 401 from an authenticated call (not POST /educator/sign-in) => session expired:
//   storage cleared, user sent to "/" with location.state.authNotice = "SESSION_EXPIRED".
//   Opt out per request with { skipAuthRedirect: true }. Public calls: { skipAuth: true }.
// - Errors are rejected as the original axios error (so err.response.data extras stay
//   readable); use getApiError(err) / messageFor(err, fallbacks) to read them.
import axios from "axios";
import { getToken, handleUnauthorized } from "../auth/sessionStore";
import { normalizeApiError, messageFor, isRetryable } from "./errors";

export const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;
export const DEFAULT_TIMEOUT_MS = 20000;
export const AI_TIMEOUT_MS = 90000;
export const UPLOAD_TIMEOUT_MS = 60000;

const SIGN_IN_PATH = "/educator/sign-in";

function readAuthHeader(config) {
  const h = config && config.headers;
  if (!h) return null;
  if (typeof h.get === "function") {
    return h.get("Authorization") || h.get("authorization") || null;
  }
  return h.Authorization || h.authorization || null;
}

function isSignIn(config) {
  const url = String((config && config.url) || "").split("?")[0];
  return url.replace(/\/+$/, "").endsWith(SIGN_IN_PATH);
}

/** True when this error should be treated as "session expired". */
export function isSessionExpiry(error) {
  const config = error && error.config;
  if (!error || !error.response || error.response.status !== 401) return false;
  if (!config || config.skipAuthRedirect) return false;
  if (isSignIn(config)) return false;
  // Only authenticated calls: a 401 on a call that carried no token is not an expiry.
  return !!readAuthHeader(config);
}

function onResponseError(error) {
  if (isSessionExpiry(error)) handleUnauthorized();
  return Promise.reject(error);
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: DEFAULT_TIMEOUT_MS,
});

api.interceptors.request.use((config) => {
  if (config.skipAuth) return config;
  const token = getToken();
  if (token && !readAuthHeader(config)) {
    if (config.headers && typeof config.headers.set === "function") {
      config.headers.set("Authorization", `Bearer ${token}`);
    } else {
      config.headers = { ...(config.headers || {}), Authorization: `Bearer ${token}` };
    }
  }
  return config;
});

api.interceptors.response.use((response) => response, onResponseError);

let legacyInstalled = false;
/**
 * Installs the same 401 => session-expired handling on the GLOBAL axios used by the
 * existing pages (called once from src/index.js). Request headers of legacy pages are
 * untouched; they keep reading localStorage.authToken / axios.defaults themselves.
 */
export function installLegacyAxiosInterceptors(instance = axios) {
  if (legacyInstalled) return;
  legacyInstalled = true;
  instance.interceptors.response.use((response) => response, onResponseError);
}

/** { status, code, message, fieldErrors, data, isNetwork, isTimeout, isCanceled, isValidation } */
export function getApiError(error) {
  return normalizeApiError(error);
}

export { messageFor, isRetryable };
export default api;
