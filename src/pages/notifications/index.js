import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { useToast } from "../../components/ui/Toast";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { getApiError, messageFor } from "../../api/client";
import { listNotifications, markNotificationRead, markAllNotificationsRead } from "../../api/notifications";
import { addDaysDateOnly, formatDateTime, formatTime, toDateOnly, todayDateOnly } from "../../lib/dates";
import { KindIcon, ChevronRightIcon } from "../../features/notifications/labels";
import { hasTarget, openTarget } from "../../features/notifications/openTarget";
import {
  decrementUnread,
  refreshUnreadCount,
  setUnreadCount,
  useUnreadState,
} from "../../features/notifications/unreadStore";
import "../../features/notifications/notifications.css";
import "./style.css";

const MAX_EMPTY_PAGES = 5;

function describeDate(iso) {
  if (!iso) return "";
  try {
    const day = toDateOnly(iso);
    const today = todayDateOnly();
    if (day === today) return `Hoje às ${formatTime(iso)}`;
    if (day === addDaysDateOnly(today, -1)) return `Ontem às ${formatTime(iso)}`;
    return formatDateTime(iso);
  } catch (e) {
    return "";
  }
}

// Fetches one logical page: keeps following nextCursor while pages come back empty (bounded).
async function fetchPage(cursor) {
  let next = cursor;
  let empties = 0;
  for (;;) {
    const page = await listNotifications(next ? { cursor: next } : {});
    if (page.items.length > 0 || !page.nextCursor) return page;
    empties += 1;
    if (empties >= MAX_EMPTY_PAGES) return page; // returns the empty page with its cursor: user can load more
    next = page.nextCursor;
  }
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { count } = useUnreadState();
  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(undefined);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [initialError, setInitialError] = useState("");
  const runRef = useRef(0);
  const moreLock = useRef(false);
  const sentinelRef = useRef(null);
  const openLock = useRef(false);

  const load = useCallback(async () => {
    const run = ++runRef.current;
    moreLock.current = false;
    setStatus("loading");
    setMoreError(false);
    setLoadingMore(false);
    try {
      const page = await fetchPage(undefined);
      if (run !== runRef.current) return;
      setItems(page.items);
      setNextCursor(page.nextCursor);
      setStatus("ready");
    } catch (err) {
      if (run !== runRef.current) return;
      setInitialError(messageFor(err, { default: "Não foi possível carregar as notificações." }));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    load();
    refreshUnreadCount();
    return () => {
      runRef.current += 1;
    };
  }, [load]);

  const loadMore = useCallback(async () => {
    if (moreLock.current || !nextCursor) return;
    moreLock.current = true;
    const run = runRef.current;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const page = await fetchPage(nextCursor);
      if (run !== runRef.current) return;
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...page.items.filter((x) => !seen.has(x.id))];
      });
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (run !== runRef.current) return;
      if (getApiError(err).code === "INVALID_CURSOR") {
        toast.error(messageFor(err, { default: "Não foi possível carregar mais notificações." }));
        moreLock.current = false;
        load();
        return;
      }
      setMoreError(true);
    } finally {
      if (run === runRef.current) {
        moreLock.current = false;
        setLoadingMore(false);
      }
    }
  }, [nextCursor, load, toast]);

  // Infinite scroll sentinel (stops while an error is shown, so it does not loop).
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !nextCursor || moreError || status !== "ready" || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) loadMore();
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [nextCursor, moreError, status, loadMore, items.length]);

  const hasUnread = items.some((x) => !x.readAt) || count > 0;

  const handleMarkAll = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setUnreadCount(0);
      toast.success("Notificações marcadas como lidas");
      await load();
      refreshUnreadCount({ force: true });
    } catch (err) {
      toast.error(messageFor(err, { default: "Não foi possível marcar como lidas. Tente de novo." }));
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpen = async (n) => {
    if (openLock.current) return;
    openLock.current = true;
    try {
      if (!n.readAt) {
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
        decrementUnread();
        markNotificationRead(n.id)
          .catch(() => {})
          .finally(() => refreshUnreadCount({ force: true }));
      }
      if (!hasTarget(n)) return;
      setBusyId(n.id);
      try {
        await openTarget(n, navigate);
      } catch (e) {
        if (e && e.unavailable) toast.error("Este item não está mais disponível.");
        else toast.error("Não foi possível abrir agora. Tente de novo.");
      }
    } finally {
      setBusyId(null);
      openLock.current = false;
    }
  };

  return (
    <div className="ds-page ntf-page">
      <Navbar activePage="notifications" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Notificações</h1>
            <p className="ds-page-header__subtitle">Avisos de atendimentos, evoluções, planos e escalas</p>
          </div>
          {status === "ready" && hasUnread && (
            <div className="ds-page-header__actions">
              <button type="button" className="ds-btn ds-btn--secondary" onClick={handleMarkAll} disabled={markingAll}>
                Marcar todas como lidas
              </button>
            </div>
          )}
        </header>

        <section className="ds-section">
          {status === "loading" && <LoadingState message="Carregando notificações..." />}
          {status === "error" && (
            <ErrorState message={initialError || "Não foi possível carregar as notificações."} onRetry={load} />
          )}
          {status === "ready" && items.length === 0 && !nextCursor && (
            <EmptyState title="Nenhuma notificação por enquanto." />
          )}
          {status === "ready" && items.length > 0 && (
            <ul className="ntf-list">
              {items.map((n) => {
                const unread = !n.readAt;
                const linked = hasTarget(n);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={`ntf-card${unread ? " ntf-card--unread" : ""}${linked ? "" : " ntf-card--static"}`}
                      onClick={() => handleOpen(n)}
                      aria-busy={busyId === n.id ? "true" : undefined}
                    >
                      <span className="ntf-card__icon"><KindIcon kind={n.kind} /></span>
                      <span className="ntf-card__main">
                        <span className="ntf-card__title">
                          {unread && <span className="ds-sr-only">Não lida. </span>}
                          {n.title}
                        </span>
                        {n.body && <span className="ntf-card__body">{n.body}</span>}
                        <span className="ntf-card__date">{describeDate(n.createdAt)}</span>
                      </span>
                      <span className="ntf-card__side">
                        {unread && <span className="ntf-card__dot" aria-hidden="true" />}
                        {linked && <ChevronRightIcon />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {status === "ready" && nextCursor && (
            <div className="ntf-more">
              {moreError && <p className="ntf-more__error" role="alert">Não foi possível carregar mais notificações.</p>}
              <button type="button" className="ds-btn ds-btn--secondary" onClick={loadMore} disabled={loadingMore}>
                {moreError ? "Tentar novamente" : loadingMore ? "Carregando..." : "Carregar mais"}
              </button>
              <div ref={sentinelRef} className="ntf-sentinel" aria-hidden="true" />
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
