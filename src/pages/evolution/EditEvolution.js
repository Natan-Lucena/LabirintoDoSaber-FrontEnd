// B2: edit a registered evolution (gap-e4 §B2).
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { getEvolution, getPlanForEvolution, updateEvolution } from "../../api/evolution";
import { getApiError, isRetryable, messageFor } from "../../api/client";
import EvolutionForm, { focusFirstInvalid } from "../../features/evolution/EvolutionForm";
import useUnsavedChanges from "../../features/evolution/useUnsavedChanges";
import {
  evolutionToFormValues,
  formSnapshot,
  toUpdatePayload,
  validateEvolution,
} from "../../features/evolution/schema";

const LOAD_FALLBACKS = {
  404: "Evolução não encontrada.",
  403: "Você não tem acesso a esta evolução.",
  default: "Não foi possível carregar a evolução.",
};

const SAVE_FALLBACKS = {
  404: "Evolução não encontrada. Ela pode ter sido removida.",
  403: "Você não tem acesso a esta evolução.",
  network: "Não foi possível confirmar a alteração. Verifique a conexão e tente novamente.",
  timeout: "Não foi possível confirmar a alteração. Verifique a conexão e tente novamente.",
  default: "Não foi possível salvar a evolução. Tente novamente.",
};

export default function EditEvolutionPage() {
  const { evolutionId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [phase, setPhase] = useState("loading");
  const [step, setStep] = useState("evolution");
  const [loadError, setLoadError] = useState({ message: "", retry: false });
  const [evolution, setEvolution] = useState(null);
  const [values, setValues] = useState(null);
  const [baseSnap, setBaseSnap] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);
  const sendingRef = useRef(false);
  const formRef = useRef(null);

  const load = useCallback(async () => {
    setPhase("loading");
    setStep("evolution");
    let evo;
    try {
      evo = await getEvolution(evolutionId);
    } catch (err) {
      setLoadError({ message: messageFor(err, LOAD_FALLBACKS), retry: isRetryable(err) });
      setPhase("error");
      return;
    }
    let goalStatuses;
    if (evo.planId) {
      setStep("plan");
      try {
        const plan = await getPlanForEvolution(evo.planId);
        goalStatuses = {};
        (plan.goals || []).forEach((g) => {
          goalStatuses[g.id] = g.status;
        });
      } catch (e) {
        goalStatuses = undefined;
      }
    }
    const initial = evolutionToFormValues(evo, goalStatuses);
    setBaseSnap(formSnapshot(initial));
    setValues(initial);
    setEvolution(evo);
    setPhase("ready");
  }, [evolutionId]);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = phase === "ready" && !saved && values && formSnapshot(values) !== baseSnap;
  const { confirmLeave } = useUnsavedChanges(dirty, {
    title: "Descartar as alterações?",
    message: "As alterações não salvas serão perdidas.",
    confirmLabel: "Descartar",
    cancelLabel: "Continuar editando",
  });

  async function leave() {
    if (!(await confirmLeave())) return;
    if (phase === "ready") navigate(`/evolucao/${evolutionId}`);
    else if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate("/evolucao");
  }

  const errors = submitted && values ? validateEvolution(values).errors : {};
  const hasErrors = Object.keys(errors).length > 0;

  async function onSubmit(event) {
    event.preventDefault();
    if (sendingRef.current) return;
    setSaveError("");
    setSubmitted(true);
    if (!validateEvolution(values).valid) {
      requestAnimationFrame(() => focusFirstInvalid(formRef.current));
      return;
    }
    sendingRef.current = true;
    setSending(true);
    try {
      await updateEvolution(
        evolutionId,
        toUpdatePayload(values, Boolean(evolution.nextSessionSuggestion))
      );
      setSaved(true);
      toast.success("Evolução atualizada");
      navigate(`/evolucao/${evolutionId}`, { replace: true });
    } catch (err) {
      const e = getApiError(err);
      if (e.isValidation && e.fieldErrors && Object.keys(e.fieldErrors).length > 0) {
        setSaveError("Revise os campos destacados.");
      } else {
        setSaveError(messageFor(err, SAVE_FALLBACKS));
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  const header = (subtitle) => (
    <header className="ds-page-header">
      <div className="ds-page-header__text">
        <button type="button" className="ds-back-link" onClick={leave}>
          <BackChevronIcon />
          <span>Voltar</span>
        </button>
        <h1 className="ds-page-header__title">Editar evolução</h1>
        {subtitle && <p className="ds-page-header__subtitle">{subtitle}</p>}
      </div>
    </header>
  );

  let body;
  if (phase === "loading") {
    body = (
      <>
        {header()}
        <LoadingState
          message={step === "plan" ? "Carregando o plano..." : "Carregando a evolução..."}
        />
      </>
    );
  } else if (phase === "error") {
    body = (
      <>
        {header()}
        <ErrorState
          message={loadError.message}
          onRetry={loadError.retry ? load : undefined}
          secondaryAction={{ label: "Voltar", onClick: () => navigate("/evolucao") }}
        />
      </>
    );
  } else {
    body = (
      <>
        {header(evolution.planTitle)}
        <form className="evf-form" onSubmit={onSubmit} noValidate ref={formRef}>
          <EvolutionForm
            values={values}
            onChange={setValues}
            errors={errors}
            sessionId={evolution.sessionId}
            planType={evolution.planType}
            showCriteria={Boolean(evolution.planId) || values.criteria.length > 0}
          />
          <div className="evf-bar-wrap">
            {submitted && hasErrors && (
              <p className="evf-banner evf-banner--error" role="alert">
                Revise os campos destacados.
              </p>
            )}
            {saveError && (
              <p className="evf-banner evf-banner--error" role="alert">
                {saveError}
              </p>
            )}
            <div className="ds-action-bar">
              <button
                type="button"
                className="ds-btn ds-btn--secondary"
                onClick={leave}
                disabled={sending}
              >
                Cancelar
              </button>
              <button type="submit" className="ds-btn ds-btn--primary" disabled={sending}>
                {sending ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>
          </div>
        </form>
      </>
    );
  }

  return (
    <div className="ds-page evf-page">
      <Navbar activePage="resources" />
      <main className="ds-container ds-container--narrow">{body}</main>
    </div>
  );
}
