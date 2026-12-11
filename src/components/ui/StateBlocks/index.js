import React from "react";

import "./style.css";

export function LoadingState({
  message = "Carregando...",
  variant = "spinner",
  lines = 3,
  className = "",
}) {
  const extra = className ? ` ${className}` : "";

  if (variant === "skeleton") {
    return (
      <div className={`ds-state ds-state--skeleton${extra}`} role="status" aria-live="polite">
        {Array.from({ length: lines }, (_, i) => (
          <span
            key={i}
            className="ds-skeleton ds-skeleton--text"
            style={i === lines - 1 && lines > 1 ? { width: "60%" } : undefined}
            aria-hidden="true"
          />
        ))}
        <span className="ds-sr-only">{message}</span>
      </div>
    );
  }

  return (
    <div className={`ds-state ds-state--loading${extra}`} role="status" aria-live="polite">
      <span className="ds-state__spinner" aria-hidden="true" />
      <p className="ds-state__message">{message}</p>
    </div>
  );
}

export function EmptyState({ title, text, icon, actions, className = "" }) {
  return (
    <div className={`ds-empty ds-state${className ? ` ${className}` : ""}`}>
      {icon && <div className="ds-empty__icon">{icon}</div>}
      <h3 className="ds-empty__title">{title}</h3>
      {text && <p className="ds-empty__text">{text}</p>}
      {actions && <div className="ds-empty__actions">{actions}</div>}
    </div>
  );
}

const AlertIcon = () => (
  <svg
    width="26"
    height="26"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    focusable="false"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v6" />
    <path d="M12 16.5v.01" />
  </svg>
);

export function ErrorState({
  title = "Algo deu errado",
  message,
  onRetry,
  retryLabel = "Tentar novamente",
  secondaryAction,
  className = "",
}) {
  const hasActions = onRetry || secondaryAction;
  return (
    <div
      className={`ds-empty ds-state ds-state--error${className ? ` ${className}` : ""}`}
      role="alert"
    >
      <div className="ds-empty__icon">
        <AlertIcon />
      </div>
      <h3 className="ds-empty__title">{title}</h3>
      {message && <p className="ds-empty__text">{message}</p>}
      {hasActions && (
        <div className="ds-empty__actions ds-state__actions">
          {onRetry && (
            <button type="button" className="ds-btn ds-btn--primary" onClick={onRetry}>
              {retryLabel}
            </button>
          )}
          {secondaryAction && (
            <button
              type="button"
              className="ds-btn ds-btn--secondary"
              onClick={secondaryAction.onClick}
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
