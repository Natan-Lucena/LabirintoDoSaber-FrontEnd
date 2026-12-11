// STUB created by F0 Foundation. Owner: F8. Replace the body; keep the export and props.
// Seam: rendered by the NavBar (F0) in the top bar on every screen with a NavBar.
// Props: { className?: string }. Must be a 44px button/link; the owner adds the unread
// counter (GET /notification/unread-count, refresh on mount and window focus).
import React from "react";
import { Link } from "react-router-dom";

const BellIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 003.4 0" />
  </svg>
);

export default function NotificationBell({ className = "" }) {
  return (
    <Link to="/notificacoes" className={`ds-nav__icon-btn ${className}`.trim()} aria-label="Notificações">
      <BellIcon />
    </Link>
  );
}

export { NotificationBell };
