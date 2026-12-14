// Route guard for every private route (layout route in App.js).
// - No token          -> <Navigate to="/" state={{ from }} />  (Login may send the user back to `from`)
// - Expired/invalid JWT -> session expired: clear + "/" with authNotice "SESSION_EXPIRED"
// - Otherwise renders the children / <Outlet/> immediately (it does not wait for /educator/me,
//   so legacy pages keep their own loading behaviour).
import React, { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSession } from "./SessionProvider";
import { getToken, handleUnauthorized, isTokenExpired } from "./sessionStore";

function ExpiredSession() {
  useEffect(() => {
    handleUnauthorized();
  }, []);
  return null;
}

export default function RequireAuth({ children }) {
  useSession(); // re-render when the session changes (logout in another tab, 401)
  const location = useLocation();
  // localStorage is the source of truth: the legacy Login writes it right before navigating.
  const token = getToken();

  if (!token) {
    return (
      <Navigate
        to="/"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }
  if (isTokenExpired(token)) return <ExpiredSession />;

  return children || <Outlet />;
}
