import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";

import Modal from "../Modal";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  tone = "primary",
  busy = false,
  onConfirm,
  onCancel,
  children,
}) {
  const confirmRef = useRef(null);
  const cancelRef = useRef(null);
  const danger = tone === "danger";

  const handleCancel = () => {
    if (!busy && onCancel) onCancel();
  };

  const footer = (
    <>
      <button
        ref={cancelRef}
        type="button"
        className="ds-btn ds-btn--secondary"
        onClick={handleCancel}
        disabled={busy}
      >
        {cancelLabel}
      </button>
      <button
        ref={confirmRef}
        type="button"
        className={`ds-btn ${danger ? "ds-btn--danger" : "ds-btn--primary"}`}
        onClick={onConfirm}
        disabled={busy}
      >
        {busy ? "Aguarde..." : confirmLabel}
      </button>
    </>
  );

  return (
    <Modal
      open={open}
      onClose={handleCancel}
      title={title}
      size="sm"
      footer={footer}
      dismissible={!busy}
      initialFocusRef={danger ? cancelRef : confirmRef}
    >
      {message && <div className="ds-text-muted">{message}</div>}
      {children}
    </Modal>
  );
}

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      if (resolverRef.current) resolverRef.current(false);
      resolverRef.current = resolve;
      setState(options);
    });
  }, []);

  const settle = useCallback((value) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setState(null);
    if (resolve) resolve(value);
  }, []);

  const value = useMemo(() => confirm, [confirm]);
  const options = state || {};

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={state !== null}
        title={options.title}
        message={options.message}
        confirmLabel={options.confirmLabel}
        cancelLabel={options.cancelLabel}
        tone={options.tone}
        onConfirm={() => settle(true)}
        onCancel={() => settle(false)}
      />
    </ConfirmContext.Provider>
  );
}

function fallbackConfirm(options = {}) {
  const text = [options.title, options.message]
    .filter((part) => typeof part === "string" && part)
    .join("\n\n");
  return Promise.resolve(window.confirm(text || "Tem certeza?"));
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  return context || fallbackConfirm;
}
