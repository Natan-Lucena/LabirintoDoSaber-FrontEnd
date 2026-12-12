import React from "react";
import { CheckIcon, InfoIcon } from "./icons";

/**
 * Inline status line; the live region is always mounted so changes are announced.
 * status: "idle" | "success" | "error" | "info"
 */
export default function GameFeedback({ status = "idle", message, onRetry }) {
  let content = null;
  if (status === "success") {
    content = (
      <p className="game-feedback game-feedback--success">
        <CheckIcon size={24} />
        <span>{message || "Muito bem!"}</span>
      </p>
    );
  } else if (status === "error") {
    content = (
      <div className="game-feedback game-feedback--error">
        <p className="game-feedback__text">{message || "Ainda não. Tente de novo."}</p>
        {onRetry ? (
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={onRetry}>
            Tentar novamente
          </button>
        ) : null}
      </div>
    );
  } else if (status === "info" && message) {
    content = (
      <p className="game-feedback game-feedback--info">
        <InfoIcon size={20} />
        <span>{message}</span>
      </p>
    );
  }
  return (
    <div className="game-status" aria-live="polite">
      {content}
    </div>
  );
}

export { GameFeedback };
