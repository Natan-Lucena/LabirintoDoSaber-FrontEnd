// ReportSession — report of one session (front F5).
// GET /task-notebook-session/report/:sessionId (gap-e4 §H1, gap-e5 §8.5):
//   totalTimeSession = SECONDS; averageTimePerQuestion / averageCorrectTime / averageIncorrectTime =
//   MILLISECONDS and may be null ("—"); percentages 0–100 or null; evolutionId?; activitySummary? +
//   activityResults? (games, never part of the accuracy — G-65).
import React, { useCallback, useEffect, useState } from "react";
import "./styles.css";
import { useNavigate, useLocation } from "react-router-dom";

import Navbar from "../../components/ui/NavBar/index.js";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import { getSessionReport } from "../../api/sessions";
import { messageFor, isRetryable } from "../../api/client";
import { formatDurationSeconds } from "../../lib/dates";
import { CATEGORY_LABELS, TASK_TYPE_LABELS, labelFrom } from "../../lib/labels";
import { printPage } from "../../lib/share";

/** ms -> "6,8 s" under a minute, "1 min 05 s" above; null -> "—" (M:sessionReport.ts formatAnswerDuration). */
export function formatAnswerMs(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(Number(ms))) return "—";
  const seconds = Math.max(0, Number(ms)) / 1000;
  if (seconds >= 60) return formatDurationSeconds(seconds);
  return `${seconds.toFixed(1).replace(".", ",")} s`;
}

/** 0–100 -> "73,5%"; null -> "—". */
function formatPercent(value) {
  if (value === null || value === undefined) return "—";
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  const rounded = Math.round(n * 10) / 10;
  return `${String(rounded).replace(".", ",")}%`;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** "3 jogos · 2 concluídos · 1 sem erro" (M:formatActivitySummary). */
export function formatActivitySummary(summary) {
  return `${plural(summary.total, "jogo", "jogos")} · ${plural(summary.completed, "concluído", "concluídos")} · ${summary.correct} sem erro`;
}

function resultLine(r) {
  return [
    r.completed ? "Concluída" : "Não concluída",
    plural(r.attempts, "tentativa", "tentativas"),
    plural(r.errors, "erro", "erros"),
    formatAnswerMs(r.durationMs),
  ].join(" · ");
}

function ReportSession() {
  const navigate = useNavigate();
  const location = useLocation();

  const sessionId =
    (location.state && location.state.sessionId) ||
    new URLSearchParams(location.search).get("sessionId") ||
    null;

  const [status, setStatus] = useState(sessionId ? "loading" : "missing");
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!sessionId) return;
    setStatus("loading");
    try {
      const data = await getSessionReport(sessionId);
      setReport(data);
      setStatus("ready");
    } catch (err) {
      setError(err);
      setStatus("error");
    }
  }, [sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  const goBack = () => {
    if (location.key !== "default") navigate(-1);
    else navigate("/home");
  };

  const title =
    status === "ready"
      ? report.sessionName || `Sessão ${String(sessionId).substring(0, 8)}`
      : "Relatório da sessão";

  const timeMetrics = report
    ? [
        { label: "Tempo total da sessão", value: formatDurationSeconds(report.totalTimeSession) },
        { label: "Tempo médio de resposta", value: formatAnswerMs(report.averageTimePerQuestion) },
        { label: "Tempo médio para acerto", value: formatAnswerMs(report.averageCorrectTime) },
        { label: "Tempo médio para erro", value: formatAnswerMs(report.averageIncorrectTime) },
      ]
    : [];
  const categoryRates = report && report.percentageByCategory ? Object.entries(report.percentageByCategory) : [];
  const typeRates = report && report.percentageByType ? Object.entries(report.percentageByType) : [];
  const summary = report && report.activitySummary;
  const results = (report && report.activityResults) || [];

  return (
    <div className="ds-page rs-page">
      <Navbar activePage="reports" />

      <main className="ds-container">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={goBack}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">{title}</h1>
            {status === "ready" && typeof report.totalQuestions === "number" && (
              <p className="ds-page-header__subtitle">
                {plural(report.totalQuestions, "questão respondida", "questões respondidas")}
              </p>
            )}
          </div>
          {status === "ready" && (
            <div className="ds-page-header__actions">
              {report.evolutionId ? (
                <button
                  type="button"
                  className="ds-btn ds-btn--secondary"
                  onClick={() => navigate(`/evolucao/${report.evolutionId}`)}
                >
                  Ver evolução
                </button>
              ) : (
                <button
                  type="button"
                  className="ds-btn ds-btn--secondary"
                  onClick={() => navigate(`/evolucao/sessao/${sessionId}`, { state: { from: "session" } })}
                >
                  Registrar evolução
                </button>
              )}
              <button type="button" className="ds-btn ds-btn--primary" onClick={printPage}>
                Imprimir
              </button>
            </div>
          )}
        </header>

        {status === "missing" && (
          <ErrorState
            title="Sessão não identificada"
            message="Abra o relatório a partir da lista de sessões do aluno."
            secondaryAction={{ label: "Voltar", onClick: goBack }}
          />
        )}

        {status === "loading" && <LoadingState message="Gerando relatório..." />}

        {status === "error" && (
          <ErrorState
            message={messageFor(error, {
              SESSION_NOT_FOUND: "Sessão não encontrada. Ela pode ter sido removida.",
              STUDENT_NOT_FOUND: "Aluno não encontrado.",
              403: "Você não tem acesso a esta sessão.",
              default: "Não foi possível carregar o relatório.",
            })}
            onRetry={isRetryable(error) ? load : undefined}
            secondaryAction={{ label: "Voltar", onClick: goBack }}
          />
        )}

        {status === "ready" && (
          <div className="ds-stack ds-stack--lg">
            <section className="ds-section">
              <h2 className="ds-section-title">Relação de tempos e taxas</h2>
              <div className="rs-times">
                {timeMetrics.map((item) => (
                  <div key={item.label} className="rs-time">
                    <span className="rs-time__label">{item.label}</span>
                    <span className="rs-time__value">{item.value}</span>
                  </div>
                ))}
              </div>
            </section>

            <div className="ds-grid ds-grid--2">
              <section className="ds-card rs-rates">
                <h2 className="ds-card__title">Taxa de acerto por categoria</h2>
                <div className="rs-rates__list">
                  {categoryRates.length > 0 ? (
                    categoryRates.map(([key, value]) => (
                      <div key={key} className="rs-rate">
                        <span className="rs-rate__label">{labelFrom(CATEGORY_LABELS, key, key)}</span>
                        <span className="rs-rate__value">{formatPercent(value)}</span>
                      </div>
                    ))
                  ) : (
                    <p className="rs-muted">Sem dados de categoria</p>
                  )}
                </div>
              </section>
              <section className="ds-card rs-rates">
                <h2 className="ds-card__title">Taxa de acerto por tipo de atividade</h2>
                <div className="rs-rates__list">
                  {typeRates.length > 0 ? (
                    typeRates.map(([key, value]) => (
                      <div key={key} className="rs-rate">
                        <span className="rs-rate__label">{labelFrom(TASK_TYPE_LABELS, key, key)}</span>
                        <span className="rs-rate__value">{formatPercent(value)}</span>
                      </div>
                    ))
                  ) : (
                    <p className="rs-muted">Sem dados de tipo</p>
                  )}
                </div>
              </section>
            </div>

            {summary && summary.total > 0 && (
              <section className="ds-card rs-games ds-print-avoid-break">
                <h2 className="ds-card__title">Atividades jogadas</h2>
                <p className="rs-games__summary">{formatActivitySummary(summary)}</p>
                <p className="rs-muted rs-games__note">Os jogos não entram na taxa de acerto.</p>
                {results.length > 0 && (
                  <ul className="rs-games__list">
                    {results.map((r) => (
                      <li key={r.id || r.taskId} className="rs-rate rs-games__item">
                        <span className="rs-rate__label">{labelFrom(TASK_TYPE_LABELS, r.taskType, "Jogo")}</span>
                        <span className="rs-games__meta">
                          {r.correct && <span className="ds-badge rs-games__badge">Sem erro</span>}
                          {resultLine(r)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <section className="ds-card rs-observation">
              <h2 className="ds-card__title">Observações da Sessão</h2>
              {report.observation ? (
                <p className="rs-observation__text">{report.observation}</p>
              ) : (
                <p className="rs-muted">Sem registro.</p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default ReportSession;
