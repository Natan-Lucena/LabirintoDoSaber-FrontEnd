import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import "./style.css";

const MAX_VISIBLE = 3;
const TONES = ["success", "error", "info", "warning"];

const noop = () => {};
const noopApi = {
  show: () => null,
  success: () => null,
  error: () => null,
  info: () => null,
  warning: () => null,
  dismiss: noop,
};

const ToastContext = createContext(null);
let warnedOutsideProvider = false;

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  focusable: "false",
  "aria-hidden": "true",
};

function ToastIcon({ tone }) {
  if (tone === "success") {
    return (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12.5l2.7 2.7L16 9.5" />
      </svg>
    );
  }
  if (tone === "error") {
    return (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5" />
        <path d="M12 16v.01" />
      </svg>
    );
  }
  if (tone === "warning") {
    return (
      <svg {...iconProps}>
        <path d="M12 3.5l9 16H3z" />
        <path d="M12 10v4" />
        <path d="M12 17v.01" />
      </svg>
    );
  }
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 8v.01" />
    </svg>
  );
}

function ToastItem({ toast, onDismiss }) {
  const { id, tone, message, action, duration } = toast;
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(duration);
  const startedRef = useRef(0);

  useEffect(() => {
    if (!duration || paused) return undefined;
    startedRef.current = Date.now();
    const timer = setTimeout(() => onDismiss(id), remainingRef.current);
    return () => {
      clearTimeout(timer);
      remainingRef.current = Math.max(
        1000,
        remainingRef.current - (Date.now() - startedRef.current)
      );
    };
  }, [duration, paused, id, onDismiss]);

  return (
    <div
      className={`ds-toast ds-toast--${tone}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="ds-toast__icon">
        <ToastIcon tone={tone} />
      </span>
      <p className="ds-toast__message">{message}</p>
      {action && (
        <button
          type="button"
          className="ds-btn ds-btn--ghost ds-btn--sm ds-toast__action"
          onClick={() => {
            if (action.onClick) action.onClick();
            onDismiss(id);
          }}
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        className="ds-toast__close"
        aria-label="Fechar aviso"
        onClick={() => onDismiss(id)}
      >
        <svg {...iconProps} width={16} height={16}>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counterRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback((message, options = {}) => {
    const tone = TONES.includes(options.tone) ? options.tone : "info";
    const duration =
      typeof options.duration === "number" ? options.duration : tone === "error" ? 6000 : 4000;
    counterRef.current += 1;
    const id = `toast-${counterRef.current}`;
    const toast = { id, tone, message, duration, action: options.action };
    setToasts((current) => [...current, toast].slice(-MAX_VISIBLE));
    return id;
  }, []);

  const api = useMemo(
    () => ({
      show,
      dismiss,
      success: (message, options) => show(message, { ...options, tone: "success" }),
      error: (message, options) => show(message, { ...options, tone: "error" }),
      info: (message, options) => show(message, { ...options, tone: "info" }),
      warning: (message, options) => show(message, { ...options, tone: "warning" }),
    }),
    [show, dismiss]
  );

  const polite = toasts.filter((toast) => toast.tone !== "error");
  const assertive = toasts.filter((toast) => toast.tone === "error");

  return (
    <ToastContext.Provider value={api}>
      {children}
      {typeof document !== "undefined" &&
        createPortal(
          <div className="ds-toast-region">
            <div className="ds-toast-region__list" role="status" aria-live="polite">
              {polite.map((toast) => (
                <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
              ))}
            </div>
            <div className="ds-toast-region__list" role="alert" aria-live="assertive">
              {assertive.map((toast) => (
                <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
              ))}
            </div>
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (context) return context;
  if (process.env.NODE_ENV !== "production" && !warnedOutsideProvider) {
    warnedOutsideProvider = true;
    console.warn("useToast() foi chamado fora de <ToastProvider>; os avisos serao ignorados.");
  }
  return noopApi;
}
