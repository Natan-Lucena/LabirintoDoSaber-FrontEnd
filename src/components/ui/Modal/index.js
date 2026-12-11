import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusable(root) {
  if (!root) return [];
  return Array.from(root.querySelectorAll(FOCUSABLE)).filter(
    (el) => !el.hasAttribute("hidden") && el.getAttribute("aria-hidden") !== "true"
  );
}

export default function Modal({
  open,
  onClose,
  title,
  size = "md",
  footer,
  children,
  dismissible = true,
  closeLabel = "Fechar",
  className = "",
  initialFocusRef,
  ariaDescribedBy,
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const dismissibleRef = useRef(dismissible);
  const initialFocusRefRef = useRef(initialFocusRef);

  onCloseRef.current = onClose;
  dismissibleRef.current = dismissible;
  initialFocusRefRef.current = initialFocusRef;

  useEffect(() => {
    if (!open) return undefined;

    const previouslyFocused = document.activeElement;
    const dialog = dialogRef.current;

    const preferred = initialFocusRefRef.current && initialFocusRefRef.current.current;
    if (preferred && typeof preferred.focus === "function") {
      preferred.focus();
    } else {
      const focusable = getFocusable(dialog);
      // Skip the close button as default target when something else is available.
      const target =
        focusable.find((el) => !el.classList.contains("ds-modal__close")) || focusable[0];
      if (target) target.focus();
      else if (dialog) dialog.focus();
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (dismissibleRef.current && onCloseRef.current) {
          event.stopPropagation();
          onCloseRef.current();
        }
        return;
      }
      if (event.key !== "Tab" || !dialog) return;

      const focusable = getFocusable(dialog);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === "function") {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const sizeClass = size === "sm" ? " ds-modal--sm" : size === "lg" ? " ds-modal--lg" : "";
  const extra = className ? ` ${className}` : "";

  return createPortal(
    <div
      className="ds-modal-overlay"
      onClick={() => {
        if (dismissible && onClose) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={`ds-modal${sizeClass}${extra}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={ariaDescribedBy}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="ds-modal__header">
          <h2 id={titleId} className="ds-modal__title">
            {title}
          </h2>
          {dismissible && (
            <button
              type="button"
              className="ds-modal__close"
              aria-label={closeLabel}
              onClick={onClose}
            >
              ×
            </button>
          )}
        </div>
        <div className="ds-modal__body">{children}</div>
        {footer && <div className="ds-modal__footer">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
