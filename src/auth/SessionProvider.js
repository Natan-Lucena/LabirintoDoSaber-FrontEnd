// Session provider: loads GET /educator/me once per login and exposes it.
//
//   const { me, clinic, role, permissions, userId, loading, error,
//           refresh, logout, signIn, isAuthenticated } = useSession();
//
// - "Login" = the token in localStorage.authToken changed. Legacy pages (Login) write
//   localStorage directly, so the provider re-checks the token on every navigation and
//   on the `storage` event (other tabs); new code should call signIn(token).
// - logout({ notice? }) clears storage + axios header and navigates to "/".
// - Mounted inside <BrowserRouter> in App.js.
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getMe } from "../api/educator";
import { normalizeApiError } from "../api/errors";
import { permissionsFor } from "./permissions";
import {
  clearSession,
  getToken,
  getUserId,
  setToken,
  setUnauthorizedHandler,
  subscribe,
  syncAxiosDefaults,
} from "./sessionStore";

const noop = () => {};
const LOGGED_OUT = Object.freeze({
  me: null,
  clinic: null,
  role: null,
  permissions: permissionsFor(null),
  userId: null,
  token: null,
  isAuthenticated: false,
  loading: false,
  error: null,
  refresh: () => Promise.resolve(null),
  logout: noop,
  signIn: noop,
});

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [token, setTokenState] = useState(() => getToken());
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(() => !!getToken());
  const [error, setError] = useState(null);
  const requestRef = useRef(0);

  // Router-aware "session expired" redirect used by the axios interceptors.
  useEffect(() => {
    setUnauthorizedHandler(({ notice }) => {
      navigate("/", { replace: true, state: { authNotice: notice } });
    });
    return () => setUnauthorizedHandler(null);
  }, [navigate]);

  // Token changes made through sessionStore (signIn, logout, 401).
  useEffect(() => subscribe(() => setTokenState(getToken())), []);

  // Token changes made directly in localStorage by legacy code (Login page).
  useEffect(() => {
    const current = getToken();
    setTokenState((prev) => (prev === current ? prev : current));
  }, [location.key]);

  // Other tabs.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === null || e.key === "authToken") setTokenState(getToken());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const load = useCallback(async () => {
    const id = ++requestRef.current;
    if (!getToken()) {
      setMe(null);
      setLoading(false);
      return null;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getMe();
      if (id !== requestRef.current) return null;
      setMe(data);
      return data;
    } catch (err) {
      if (id !== requestRef.current) return null;
      // 401 is handled globally (redirect); other errors keep the user logged in.
      setError(normalizeApiError(err));
      return null;
    } finally {
      if (id === requestRef.current) setLoading(false);
    }
  }, []);

  // Compatibility: the legacy Profile page updates name/photo with its own calls and the
  // NavBar used to re-fetch /educator/me on every page. Re-read `me` once when leaving
  // the profile area so the avatar is not stale. New code calls refresh() after edits.
  const prevPathRef = useRef(location.pathname);
  useEffect(() => {
    const prev = (prevPathRef.current || "").toLowerCase();
    const next = (location.pathname || "").toLowerCase();
    prevPathRef.current = location.pathname;
    const wasProfile = prev.startsWith("/profile") || prev.startsWith("/perfil");
    const isProfile = next.startsWith("/profile") || next.startsWith("/perfil");
    if (wasProfile && !isProfile && getToken()) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    syncAxiosDefaults(token);
    setMe(null);
    if (token) {
      load();
    } else {
      requestRef.current += 1;
      setLoading(false);
      setError(null);
    }
  }, [token, load]);

  const logout = useCallback(
    ({ notice } = {}) => {
      requestRef.current += 1;
      clearSession();
      setMe(null);
      navigate("/", {
        replace: true,
        state: notice ? { authNotice: notice } : undefined,
      });
    },
    [navigate]
  );

  const signIn = useCallback((newToken) => {
    setToken(newToken);
  }, []);

  const value = useMemo(() => {
    const clinic = (me && me.clinic) || null;
    return {
      me,
      clinic,
      role: clinic ? clinic.role : null,
      permissions: permissionsFor(clinic),
      userId: token ? (me && me.id) || getUserId() : null,
      token,
      isAuthenticated: !!token,
      loading,
      error,
      refresh: load,
      logout,
      signIn,
    };
  }, [me, token, loading, error, load, logout, signIn]);

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

/** Safe outside the provider: returns a logged-out shape with no-op functions. */
export function useSession() {
  return useContext(SessionContext) || LOGGED_OUT;
}
