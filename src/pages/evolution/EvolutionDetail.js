// B2 detail: /evolucao/:evolutionId (read-only; editing lives in EditEvolution).
import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import StatusBadge from "../../components/ui/StatusBadge";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import { getEvolution } from "../../api/evolution";
import { messageFor, isRetryable } from "../../api/client";
import {
  formatSessionDate,
  criteriaSummary,
  achievedCount,
  evolutionPlanTitle,
  criterionCountsLine,
  CRITERION_RESULT_LABELS,
  GOAL_STATUS_LABELS,
} from "../../features/evolution/format";
import "../../features/evolution/evolution-read.css";

const RESULT_TONE = {
  ACHIEVED: "success",
  PARTIAL: "warning",
  NOT_ACHIEVED: "danger",
  NOT_OBSERVED: "neutral",
};

export default function EvolutionDetailPage() {
  const { evolutionId } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: "loading", evo: null, err: null });

  const load = useCallback(() => {
    setState({ status: "loading", evo: null, err: null });
    getEvolution(evolutionId)
      .then((evo) => setState({ status: "ok", evo, err: null }))
      .catch((err) => setState({ status: "error", evo: null, err }));
  }, [evolutionId]);

  useEffect(() => {
    load();
  }, [load]);

  const goBack = () => {
    if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate("/evolucao");
  };

  const { evo, err } = state;

  return (
    <div className="ds-page evr-page">
      <Navbar activePage="resources" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={goBack}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Evolução da sessão</h1>
            {evo && (
              <p className="ds-page-header__subtitle">{formatSessionDate(evo.sessionDate)}</p>
            )}
          </div>
          {evo && (
            <div className="ds-page-header__actions">
              <Link to={`/evolucao/${evo.id}/editar`} className="ds-btn ds-btn--primary">
                Editar
              </Link>
              <Link to={`/alunos/${evo.studentId}/prontuario`} className="ds-btn ds-btn--secondary">
                Ver prontuário
              </Link>
            </div>
          )}
        </header>

        {state.status === "loading" && <LoadingState message="Carregando a evolução..." />}
        {state.status === "error" && (
          <ErrorState
            message={messageFor(err, {
              404: "Evolução não encontrada.",
              403: "Você não tem acesso a esta evolução.",
              default: "Não foi possível carregar a evolução.",
            })}
            onRetry={isRetryable(err) ? load : undefined}
            secondaryAction={{ label: "Voltar", onClick: () => navigate("/evolucao") }}
          />
        )}

        {evo && <DetailBody evo={evo} />}
      </main>
    </div>
  );
}

function DetailBody({ evo }) {
  const criteria = evo.criteria || [];
  const goalUpdates = evo.goalUpdates || [];
  const goalName = (goalId) => {
    const c = criteria.find((x) => x.goalId && x.goalId === goalId);
    return c ? c.description : "Meta do plano";
  };
  return (
    <div className="ds-stack">
      <section className="ds-card evr-summary">
        <h2 className="evr-summary__title">{evolutionPlanTitle(evo.planType, evo.planTitle)}</h2>
        <div className="evr-summary__meta">
          <span>{criteriaSummary(achievedCount(criteria), criteria.length)}</span>
          {evo.authorName && <span>por {evo.authorName}</span>}
          {evo.durationMinutes ? <span>{evo.durationMinutes} min</span> : null}
        </div>
      </section>

      {criteria.length > 0 && (
        <section className="ds-section">
          <h2 className="ds-section-title">Critérios</h2>
          <ul className="evr-list">
            {criteria.map((c) => {
              const counts = criterionCountsLine(c);
              return (
                <li key={c.id} className="ds-card evr-criterion">
                  <div className="evr-criterion__head">
                    <span className="evr-criterion__desc">{c.description}</span>
                    <StatusBadge tone={RESULT_TONE[c.result] || "neutral"}>
                      {CRITERION_RESULT_LABELS[c.result] || c.result}
                    </StatusBadge>
                  </div>
                  {c.successCriterion && (
                    <p className="evr-criterion__line">Critério de sucesso: {c.successCriterion}</p>
                  )}
                  {counts && <p className="evr-criterion__line">{counts}</p>}
                  {c.note && <p className="evr-criterion__note">{c.note}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="ds-section">
        <h2 className="ds-section-title">Registro descritivo</h2>
        <p className="ds-card evr-text">{evo.descriptiveRecord}</p>
      </section>

      {evo.nextSessionSuggestion && evo.nextSessionSuggestion.trim() && (
        <section className="ds-section">
          <h2 className="ds-section-title">Sugestão para a próxima sessão</h2>
          <p className="ds-card evr-text">{evo.nextSessionSuggestion}</p>
        </section>
      )}

      {goalUpdates.length > 0 && (
        <section className="ds-section">
          <h2 className="ds-section-title">Metas atualizadas</h2>
          <ul className="evr-list">
            {goalUpdates.map((g) => (
              <li key={g.goalId} className="ds-card evr-goal">
                <span>{goalName(g.goalId)}</span>
                <span className="evr-goal__status">{GOAL_STATUS_LABELS[g.status] || g.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
