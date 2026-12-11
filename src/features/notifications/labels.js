import React from "react";

const svg = (children) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);

const ICONS = {
  APPOINTMENTS_TODAY: () => svg(<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
  EVOLUTION_PENDING: () => svg(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3h6v3H9zM9 12h4M9 16h2" /><path d="M15 17l4-4" /></>),
  PLAN_REVIEW_DUE: () => svg(<><path d="M5 22V3" /><path d="M5 4h13l-2.5 4L18 12H5" /></>),
  SCALE_DRAFT_STALE: () => svg(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3h6v3H9z" /><path d="M9 11l1.5 1.5L13 10M9 16l1.5 1.5L13 15" /></>),
};

export const BellIcon = () =>
  svg(<><path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 003.4 0" /></>);

export const ChevronRightIcon = () => svg(<path d="M9 6l6 6-6 6" />);

export function KindIcon({ kind }) {
  const Icon = ICONS[kind] || BellIcon;
  return <Icon />;
}
