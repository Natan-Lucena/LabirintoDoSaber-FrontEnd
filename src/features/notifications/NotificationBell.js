// Bell with unread counter. Rendered by the shared NavBar on every authenticated page.
// Must be cheap and must never break a page: failures are silent.
import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../auth/SessionProvider";
import { getToken } from "../../auth/sessionStore";
import { capCount } from "../../lib/format";
import { BellIcon } from "./labels";
import { refreshUnreadCount, useUnreadState } from "./unreadStore";
import "./notifications.css";

export default function NotificationBell({ className = "" }) {
  const session = useSession();
  const authed = !!(session && session.isAuthenticated) || !!getToken();
  const { count } = useUnreadState();

  useEffect(() => {
    if (!authed) return undefined;
    refreshUnreadCount();
    const onFocus = () => refreshUnreadCount();
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshUnreadCount();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [authed]);

  const shown = authed ? count : 0;
  const label =
    shown <= 0 ? "Notificações" : shown === 1 ? "1 notificação não lida" : `${shown} notificações não lidas`;

  return (
    <Link to="/notificacoes" className={`ds-nav__icon-btn ${className}`.trim()} aria-label={label}>
      <BellIcon />
      {shown > 0 && (
        <span className={`ds-nav__badge ntf-badge${shown > 9 ? " ntf-badge--wide" : ""}`} aria-hidden="true">{capCount(shown)}</span>
      )}
    </Link>
  );
}

export { NotificationBell };
