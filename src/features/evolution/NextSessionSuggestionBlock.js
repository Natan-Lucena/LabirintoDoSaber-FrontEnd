// "Sugestão para a próxima sessão": editable text + on-demand AI suggestion (never auto-retried).
import React, { useEffect, useRef, useState } from "react";
import { generateNextSessionSuggestion } from "../../api/evolution";
import { messageFor } from "../../api/client";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { MAX_RECORD, MAX_SUGGESTION, toCriteriaInput, validateEvolution } from "./schema";

const ERROR_TEXTS = {
  network: "Sem resposta da IA. Verifique a conexão e tente novamente.",
  timeout: "Sem resposta da IA. Verifique a conexão e tente novamente.",
  SESSION_NOT_FINISHED: "A sessão ainda não foi finalizada. Finalize-a para gerar a sugestão.",
  default: "Não foi possível gerar a sugestão. Tente novamente.",
};

export default function NextSessionSuggestionBlock({ sessionId, values, onChange, error }) {
  const confirm = useConfirm();
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState("");
  const [rationale, setRationale] = useState("");
  const aliveRef = useRef(true);
  const busyRef = useRef(false);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const value = values.nextSessionSuggestion || "";

  async function generate() {
    if (busyRef.current || !sessionId) return;
    busyRef.current = true;
    setLoading(true);
    setFailure("");
    const payload = { sessionId };
    const record = String(values.descriptiveRecord || "").trim();
    if (record && record.length <= MAX_RECORD) payload.descriptiveRecord = record;
    const { errors } = validateEvolution(values);
    const hasCriteriaErrors = Object.keys(errors).some((k) => k.startsWith("criteria"));
    if (!hasCriteriaErrors && (values.criteria || []).length > 0) {
      payload.criteria = toCriteriaInput(values.criteria);
    }
    try {
      const res = await generateNextSessionSuggestion(payload);
      if (!aliveRef.current) return;
      const text = res && typeof res.suggestion === "string" ? res.suggestion : "";
      if (!text) {
        setFailure(ERROR_TEXTS.default);
        return;
      }
      if (value.trim()) {
        const ok = await confirm({
          title: "Substituir a sugestão?",
          message: "O texto atual da sugestão será trocado pela sugestão da IA.",
          confirmLabel: "Substituir",
          cancelLabel: "Manter texto",
        });
        if (!ok || !aliveRef.current) return;
      }
      onChange(text.slice(0, MAX_SUGGESTION));
      setRationale(res && typeof res.rationale === "string" ? res.rationale : "");
    } catch (err) {
      if (!aliveRef.current) return;
      setFailure(messageFor(err, ERROR_TEXTS));
    } finally {
      busyRef.current = false;
      if (aliveRef.current) setLoading(false);
    }
  }

  return (
    <section className="ds-card evf-card" aria-labelledby="evf-suggestion-title">
      <h2 className="ds-section-title evf-card__title" id="evf-suggestion-title">
        Sugestão para a próxima sessão
      </h2>
      <p className="ds-field__hint evf-note">
        A IA sugere um foco para a próxima sessão com base nesta sessão e nas últimas evoluções.
        Revise e edite antes de salvar.
      </p>
      <div className="ds-field">
        <label className="ds-label" htmlFor="nextSessionSuggestion">
          Sugestão para a próxima sessão
        </label>
        <textarea
          id="nextSessionSuggestion"
          className="ds-textarea evf-textarea"
          rows={4}
          maxLength={MAX_SUGGESTION}
          placeholder="Escreva ou gere uma sugestão (opcional)."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? "nextSessionSuggestion-error" : undefined}
        />
        {error && (
          <p className="ds-field__error" id="nextSessionSuggestion-error">
            {error}
          </p>
        )}
      </div>
      {rationale && <p className="ds-field__hint evf-rationale">{rationale}</p>}
      <div className="evf-ai-row">
        <button
          type="button"
          className="ds-btn ds-btn--secondary"
          onClick={generate}
          disabled={loading}
        >
          {failure ? "Tentar novamente" : "Gerar sugestão"}
        </button>
        <p className="ds-field__hint evf-ai-status" aria-live="polite">
          {loading ? "Gerando a sugestão... isso pode levar cerca de 30 segundos." : ""}
        </p>
      </div>
      {failure && (
        <p className="evf-banner evf-banner--error" role="alert">
          {failure}
        </p>
      )}
    </section>
  );
}
