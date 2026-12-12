// Shared core of the AI anamnese summary (gap-e4 §D1), used by the seam block and the full page.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  listAnamneseResponsesByStudent,
  listAnamneseTemplates,
  generateAnamneseSummary,
  mostRecentResponse,
} from "../../api/anamnese";
import { getApiError, messageFor } from "../../api/client";
import { formatDate } from "../../lib/dates";
import { useToast } from "../../components/ui/Toast";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import { splitSummaryTopics } from "./summaryTopics";
import "./anamnese-summary.css";

const COMPACT_TOPICS = 4;
const GEN_FAILED = "Não foi possível gerar a síntese. Tente novamente.";

export default function AnamneseSummaryPanel({
  studentId,
  responseId,
  compact = false,
  onResponseChange,
  onSelectResponse,
}) {
  const toast = useToast();
  const [responses, setResponses] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | error | ready
  const [loadError, setLoadError] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");

  const load = useCallback(async () => {
    setStatus("loading");
    setLoadError(null);
    try {
      const list = await listAnamneseResponsesByStudent(studentId);
      setResponses(list);
      setStatus("ready");
    } catch (err) {
      setLoadError(err);
      setStatus("error");
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (compact) return undefined;
    let cancelled = false;
    listAnamneseTemplates()
      .then((list) => {
        if (!cancelled) setTemplates(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [compact]);

  const current = useMemo(() => {
    if (responseId) {
      const found = responses.find((r) => r.id === responseId);
      if (found) return found;
    }
    return mostRecentResponse(responses);
  }, [responses, responseId]);

  useEffect(() => {
    if (onResponseChange) onResponseChange(status === "ready" ? current : null);
  }, [current, status, onResponseChange]);

  useEffect(() => {
    setGenError("");
  }, [current?.id]);

  const templateTitle = (r) =>
    templates.find((t) => t.id === r.templateId)?.title || "Anamnese";

  const handleGenerate = async () => {
    if (!current || generating) return;
    setGenerating(true);
    setGenError("");
    try {
      const updated = await generateAnamneseSummary(current.id);
      setResponses((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      toast.success("Síntese gerada");
    } catch (err) {
      setGenError(
        messageFor(err, {
          NO_ANSWERS_TO_SUMMARIZE:
            "A anamnese ainda não tem respostas para resumir. Preencha-a antes.",
          403: "Você não tem acesso a esta anamnese.",
          AI_GENERATION_FAILED: GEN_FAILED,
          AI_INVALID_OUTPUT: GEN_FAILED,
          default: GEN_FAILED,
          network: GEN_FAILED,
          timeout: GEN_FAILED,
        })
      );
    } finally {
      setGenerating(false);
    }
  };

  if (status === "loading") {
    return <LoadingState message="Carregando a anamnese" />;
  }
  if (status === "error") {
    return (
      <ErrorState
        title="Não foi possível carregar a anamnese"
        message={
          getApiError(loadError).status === 403
            ? "Você não tem acesso a esta anamnese."
            : undefined
        }
        onRetry={load}
      />
    );
  }

  if (!current) {
    return compact ? (
      <p className="asum__muted">Nenhuma anamnese registrada</p>
    ) : (
      <div className="ds-empty">
        <h3 className="ds-empty__title">Nenhuma anamnese registrada</h3>
      </div>
    );
  }

  const summary = current.summary;
  const outdated = Boolean(summary && current.summaryOutdated);
  const allTopics = summary ? splitSummaryTopics(summary.text) : [];
  const topics = compact ? allTopics.slice(0, COMPACT_TOPICS) : allTopics;
  const statusId = `asum-status-${current.id}`;

  return (
    <div className={`asum${compact ? " asum--compact" : ""}`}>
      {!compact && responses.length > 1 && (
        <div className="ds-field asum__chooser">
          <label className="ds-label" htmlFor="asum-chooser">
            Anamnese
          </label>
          <select
            id="asum-chooser"
            className="ds-select"
            value={current.id}
            onChange={(e) => onSelectResponse && onSelectResponse(e.target.value)}
          >
            {responses.map((r) => (
              <option key={r.id} value={r.id}>
                {`${templateTitle(r)} · Respondida em ${formatDate(r.answeredAt)}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {outdated && (
        <p className="asum__warning">A anamnese mudou depois desta síntese</p>
      )}

      {summary ? (
        <div className={compact ? "asum__card" : "ds-card asum__card"}>
          <p className="asum__meta">Gerada em {formatDate(summary.generatedAt)}</p>
          <ul className="asum__topics">
            {topics.map((t, i) => (
              <li key={i} className="asum__topic">
                {"• "}
                {t}
              </li>
            ))}
          </ul>
          {compact && (
            <Link
              className="ds-link"
              to={`/alunos/${studentId}/anamnese/sintese?responseId=${encodeURIComponent(
                current.id
              )}`}
            >
              Ver síntese completa
            </Link>
          )}
        </div>
      ) : (
        <p className="asum__muted">Esta anamnese ainda não tem síntese.</p>
      )}

      {genError && (
        <p className="asum__error" role="alert">
          {genError}
        </p>
      )}

      <div className="asum__actions">
        <button
          type="button"
          className="ds-btn ds-btn--primary"
          onClick={handleGenerate}
          disabled={generating}
          aria-describedby={generating ? statusId : undefined}
        >
          {summary ? "Gerar de novo" : "Gerar síntese"}
        </button>
      </div>
      <p id={statusId} className="asum__status" aria-live="polite">
        {generating ? "Gerando a síntese. Isso pode levar até 90 segundos." : ""}
      </p>

      <p className="asum__footer">Sugestão da IA, sem diagnóstico. O profissional revisa.</p>
    </div>
  );
}
