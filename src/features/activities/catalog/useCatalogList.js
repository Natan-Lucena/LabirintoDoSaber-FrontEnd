// Paged TaskCatalog list (GET /task/catalog). Any change of params restarts the list (drops the cursor).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listTaskCatalog } from "../../../api/tasks";
import { getApiError, messageFor } from "../../../api/client";

export default function useCatalogList({ source, limit, filters, enabled = true, onNotice }) {
  const key = JSON.stringify({ source, limit, ...filters });
  const params = useMemo(() => JSON.parse(key), [key]);
  const [state, setState] = useState({ status: "idle", items: [], nextCursor: undefined });
  const [loadingMore, setLoadingMore] = useState(false);
  const reqRef = useRef(0);
  const noticeRef = useRef(onNotice);
  noticeRef.current = onNotice;

  const load = useCallback(() => {
    const id = ++reqRef.current;
    setLoadingMore(false);
    setState({ status: "loading", items: [], nextCursor: undefined });
    listTaskCatalog(params)
      .then((page) => {
        if (id === reqRef.current) setState({ status: "ready", items: page.items, nextCursor: page.nextCursor });
      })
      .catch(() => {
        if (id === reqRef.current) setState({ status: "error", items: [], nextCursor: undefined });
      });
  }, [params]);

  useEffect(() => {
    if (!enabled) {
      reqRef.current += 1;
      setState({ status: "idle", items: [], nextCursor: undefined });
      return undefined;
    }
    load();
    return () => {
      reqRef.current += 1;
    };
  }, [enabled, load]);

  const loadMore = useCallback(() => {
    if (!state.nextCursor || loadingMore) return;
    const id = reqRef.current;
    setLoadingMore(true);
    listTaskCatalog({ ...params, cursor: state.nextCursor })
      .then((page) => {
        if (id !== reqRef.current) return;
        setState((s) => ({ status: "ready", items: [...s.items, ...page.items], nextCursor: page.nextCursor }));
        setLoadingMore(false);
      })
      .catch((err) => {
        if (id !== reqRef.current) return;
        const { code } = getApiError(err);
        if (code === "INVALID_CURSOR") {
          if (noticeRef.current) noticeRef.current("Não foi possível carregar mais itens. Atualize a lista.");
          load();
          return;
        }
        if (noticeRef.current) {
          noticeRef.current(messageFor(err, { default: "Não foi possível carregar mais itens. Tente novamente." }));
        }
        setLoadingMore(false);
      });
  }, [state.nextCursor, loadingMore, params, load]);

  return { ...state, loadingMore, reload: load, loadMore };
}
