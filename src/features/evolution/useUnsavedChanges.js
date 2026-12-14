// Unsaved-changes guard for BrowserRouter (no data router, so no useBlocker).
// Guards: beforeunload (tab close / reload), in-app <a href> clicks (captured before React Router),
// and explicit leaves through confirmLeave(). The browser Back button is NOT intercepted.
import { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useConfirm } from "../../components/ui/ConfirmDialog";

export default function useUnsavedChanges(isDirty, options = {}) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const dirtyRef = useRef(false);
  const bypassRef = useRef(false);
  const optionsRef = useRef(options);
  dirtyRef.current = Boolean(isDirty);
  optionsRef.current = options;

  const ask = useCallback(async () => {
    const { title, message, confirmLabel, cancelLabel } = optionsRef.current;
    return Boolean(
      await confirm({ title, message, confirmLabel, cancelLabel, tone: "danger" })
    );
  }, [confirm]);

  const confirmLeave = useCallback(async () => {
    if (!dirtyRef.current || bypassRef.current) return true;
    return ask();
  }, [ask]);

  const bypass = useCallback(() => {
    bypassRef.current = true;
  }, []);

  useEffect(() => {
    function onBeforeUnload(event) {
      if (!dirtyRef.current || bypassRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  useEffect(() => {
    async function onClick(event) {
      if (!dirtyRef.current || bypassRef.current) return;
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target && event.target.closest ? event.target.closest("a[href]") : null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      let url;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch (e) {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search &&
        url.hash !== ""
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const target = `${url.pathname}${url.search}${url.hash}`;
      if (await ask()) {
        bypassRef.current = true;
        navigate(target);
      }
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [ask, navigate]);

  return { confirmLeave, bypass };
}
