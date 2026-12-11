import React from "react";

const TONE_CLASS = {
  brand: "ds-badge",
  success: "ds-badge",
  info: "ds-badge",
  neutral: "ds-badge ds-badge--neutral",
  warning: "ds-badge ds-badge--warning",
  danger: "ds-badge ds-badge--danger",
};

export default function StatusBadge({ tone = "neutral", children, className = "", title }) {
  const base = TONE_CLASS[tone] || TONE_CLASS.neutral;
  return (
    <span className={className ? `${base} ${className}` : base} title={title}>
      {children}
    </span>
  );
}
