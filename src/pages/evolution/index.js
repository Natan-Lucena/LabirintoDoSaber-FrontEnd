// B4 hub: /evolucao. Pending sessions + recent evolutions, loaded independently.
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { listEvolutions, listPendingEvolutions } from "../../api/evolution";
import { formatDate } from "../../lib/dates";
import EvolutionSummaryCard from "../../features/evolution/EvolutionSummaryCard";
import "../../features/evolution/evolution-read.css";

function useLoader(fetcher) {
  const [state, setState] = useState({ status: "loading", items: [] });
  const load = useCallback(() => {
    setState({ status: "loading", items: [] });
    fetcher()
      .then((items) => setState({ status: "ok", items }))
      .catch(() => setState({ status: "error", items: [] }));
  }, [fetcher]);
  useEffect(() => {
    load();
  }, [load]);
  return [state, load];
}

const fetchPending = () => listPendingEvolutions();
const fetchRecent = () => listEvolutions({ limit: 20 });

export default function EvolutionHubPage() {
  const navigate = useNavigate();
  const [pending, reloadPending] = useLoader(fetchPending);
  const [recent, reloadRecent] = useLoader(fetchRecent);

  return (
    <div className="ds-page evr-page">
      <Navbar activePage="resources" />
      <main className="ds-container">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Evolução da sessão</h1>
            <p className="ds-page-header__subtitle">Acompanhe o progresso de cada atendimento</p>
          </div>
        </header>

        <div className="evr-columns">
          <section className="ds-section" aria-labelledby="evr-pending-title">
            <div className="evr-section-head">
              <h2 className="ds-section-title" id="evr-pending-title">Sessões sem evolução</h2>
              {pending.items.length > 0 && (
                <span className="ds-badge ds-badge--warning">{pending.items.length}</span>
              )}
            </div>
            {pending.status === "loading" && <LoadingState message="Carregando as sessões..." />}
            {pending.status === "error" && (
              <ErrorState
                message="Não foi possível carregar as sessões sem evolução."
                onRetry={reloadPending}
              />
            )}
            {pending.status === "ok" && pending.items.length === 0 && (
              <EmptyState title="Nenhuma sessão aguardando evolução." />
            )}
            {pending.status === "ok" && pending.items.length > 0 && (
              <ul className="evr-list">
                {pending.items.map((p) => (
                  <li key={p.sessionId}>
                    <button
                      type="button"
                      className="ds-card ds-card--interactive evr-pending"
                      aria-label={`Registrar evolução de ${p.studentName}`}
                      onClick={() =>
                        navigate(`/evolucao/sessao/${p.sessionId}`, {
                          state: { studentId: p.studentId, studentName: p.studentName },
                        })
                      }
                    >
                      <span className="evr-pending__text">
                        <span className="evr-pending__name">{p.studentName}</span>
                        <span className="evr-pending__meta">
                          {p.sessionName} · {formatDate(p.finishedAt)}
                        </span>
                      </span>
                      <span className="evr-pending__action" aria-hidden="true">
                        Registrar evolução
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ds-section" aria-labelledby="evr-recent-title">
            <div className="evr-section-head">
              <h2 className="ds-section-title" id="evr-recent-title">Evoluções recentes</h2>
            </div>
            {recent.status === "loading" && <LoadingState message="Carregando as evoluções..." />}
            {recent.status === "error" && (
              <ErrorState
                message="Não foi possível carregar as evoluções recentes."
                onRetry={reloadRecent}
              />
            )}
            {recent.status === "ok" && recent.items.length === 0 && (
              <EmptyState title="Nenhuma evolução registrada ainda." />
            )}
            {recent.status === "ok" && recent.items.length > 0 && (
              <ul className="evr-list">
                {recent.items.map((s) => (
                  <li key={s.id}>
                    <EvolutionSummaryCard summary={s} showStudent />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
