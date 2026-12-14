// B1: register the evolution of a finished session (gap-e4 §B1).
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import {
  createEvolution,
  existingEvolutionIdFrom,
  getEvolutionContext,
} from "../../api/evolution";
import { getApiError, isRetryable, messageFor } from "../../api/client";
import { formatDate, toDateOnly } from "../../lib/dates";
import EvolutionForm, { focusFirstInvalid } from "../../features/evolution/EvolutionForm";
import SessionActivitiesBlock from "../../features/evolution/SessionActivitiesBlock";
import useUnsavedChanges from "../../features/evolution/useUnsavedChanges";
import { planCardDescription } from "../../features/evolution/format";
import {
  formSnapshot,
  initialEvolutionValues,
  toCreatePayload,
  validateEvolution,
} from "../../features/evolution/schema";

const LOAD_FALLBACKS = {
  SESSION_NOT_FOUND: "Sessão não encontrada. Ela pode ter sido removida.",
  SESSION_NOT_FINISHED:
    "Esta sessão ainda não foi encerrada. Encerre a sessão antes de registrar a evolução.",
  404: "Sessão não encontrada. Ela pode ter sido removida.",
  403: "Você não tem acesso a esta sessão.",
  network: "Sem conexão para carregar a sessão. Verifique a rede e tente novamente.",
  default: "Não foi possível abrir a evolução desta sessão.",
};

function loadMessage(err) {
  const e = getApiError(err);
  if (e.isTimeout) {
    return "Sem conexão para carregar a sessão. Verifique a rede e tente novamente.";
  }
  if (e.status >= 500) {
    return "Não foi possível carregar a sessão. Tente novamente.";
  }
  return messageFor(err, LOAD_FALLBACKS);
}

const SAVE_FALLBACKS = {
  network: "Não foi possível confirmar o registro. Verifique a conexão e tente novamente.",
  timeout: "Não foi possível confirmar o registro. Verifique a conexão e tente novamente.",
  default: "Não foi possível salvar a evolução. Tente novamente.",
};

const draftKey = (sessionId) => `evf-draft:${sessionId}`;

function readDraft(sessionId) {
  try {
    const raw = window.sessionStorage.getItem(draftKey(sessionId));
    if (!raw) return null;
    window.sessionStorage.removeItem(draftKey(sessionId));
    const d = JSON.parse(raw);
    return {
      descriptiveRecord: typeof d.descriptiveRecord === "string" ? d.descriptiveRecord : "",
      nextSessionSuggestion:
        typeof d.nextSessionSuggestion === "string" ? d.nextSessionSuggestion : "",
    };
  } catch (e) {
    return null;
  }
}

export default function RegisterEvolutionPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const hint = location.state || {};

  const [phase, setPhase] = useState("loading");
  const [loadError, setLoadError] = useState({ message: "", retry: false });
  const [context, setContext] = useState(null);
  const [values, setValues] = useState(null);
  const [baseSnap, setBaseSnap] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [outcome, setOutcome] = useState(null);
  const sendingRef = useRef(false);
  const doneTitleRef = useRef(null);
  const formRef = useRef(null);

  const load = useCallback(async () => {
    setPhase("loading");
    try {
      const ctx = await getEvolutionContext(sessionId);
      if (ctx && ctx.existingEvolutionId) {
        navigate(`/evolucao/${ctx.existingEvolutionId}`, { replace: true });
        return;
      }
      const initial = initialEvolutionValues(ctx);
      const draft = readDraft(sessionId);
      setBaseSnap(formSnapshot(initial));
      setValues(draft ? { ...initial, ...draft } : initial);
      setContext(ctx);
      setPhase("ready");
    } catch (err) {
      setLoadError({ message: loadMessage(err), retry: isRetryable(err) });
      setPhase("error");
    }
  }, [sessionId, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = phase === "ready" && !outcome && values && formSnapshot(values) !== baseSnap;
  const { confirmLeave, bypass } = useUnsavedChanges(dirty, {
    title: "Sair sem salvar a evolução?",
    message: "As alterações não salvas serão perdidas.",
    confirmLabel: "Sair sem salvar",
    cancelLabel: "Continuar editando",
  });

  useEffect(() => {
    if (outcome && doneTitleRef.current) doneTitleRef.current.focus();
  }, [outcome]);

  async function leave(target) {
    if (!(await confirmLeave())) return;
    if (target) navigate(target);
    else if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate("/evolucao");
  }

  function goCreatePlan() {
    const session = context.session;
    try {
      window.sessionStorage.setItem(
        draftKey(sessionId),
        JSON.stringify({
          descriptiveRecord: values.descriptiveRecord,
          nextSessionSuggestion: values.nextSessionSuggestion,
        })
      );
    } catch (e) {
      // storage unavailable: the typed text is simply not carried over
    }
    bypass();
    navigate(
      `/planos/novo?studentId=${encodeURIComponent(session.studentId)}&type=PE&sessionDate=${toDateOnly(
        session.startedAt
      )}`,
      { state: { returnTo: location.pathname } }
    );
  }

  const errors = submitted && values ? validateEvolution(values).errors : {};
  const hasErrors = Object.keys(errors).length > 0;

  async function onSubmit(event) {
    event.preventDefault();
    if (sendingRef.current) return;
    setSaveError("");
    setSubmitted(true);
    const result = validateEvolution(values);
    if (!result.valid) {
      requestAnimationFrame(() => focusFirstInvalid(formRef.current));
      return;
    }
    sendingRef.current = true;
    setSending(true);
    try {
      await createEvolution(toCreatePayload(sessionId, context, values));
      setOutcome({ kind: "saved" });
    } catch (err) {
      const existing = existingEvolutionIdFrom(err);
      const e = getApiError(err);
      if (existing || (e.status === 409 && e.code === "EVOLUTION_ALREADY_EXISTS")) {
        setOutcome({ kind: "exists", evolutionId: existing });
      } else if (e.isValidation && e.fieldErrors && Object.keys(e.fieldErrors).length > 0) {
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
        <button type="button" className="ds-back-link" onClick={() => leave()}>
          <BackChevronIcon />
          <span>Voltar</span>
        </button>
        <h1 className="ds-page-header__title">Evolução da sessão</h1>
        {subtitle && <p className="ds-page-header__subtitle">{subtitle}</p>}
      </div>
    </header>
  );

  let body;
  if (phase === "loading") {
    body = (
      <>
        {header(hint.studentName)}
        <LoadingState message="Carregando a sessão..." />
      </>
    );
  } else if (phase === "error") {
    body = (
      <>
        {header(hint.studentName)}
        <ErrorState
          message={loadError.message}
          onRetry={loadError.retry ? load : undefined}
          secondaryAction={{ label: "Voltar ao início", onClick: () => navigate("/home") }}
        />
      </>
    );
  } else {
    const session = context.session;
    const plan = context.plan;
    const subtitle = `${session.studentName} · ${formatDate(session.startedAt)}`;
    if (outcome) {
      const saved = outcome.kind === "saved";
      body = (
        <>
          {header(subtitle)}
          <section className="ds-card evf-card evf-done" aria-live="polite">
            <h2 className="evf-done__title ds-section-title" tabIndex={-1} ref={doneTitleRef}>
              {saved ? "Evolução registrada" : "Evolução já registrada"}
            </h2>
            <p className="evf-done__text">
              {saved
                ? "O prontuário do paciente foi atualizado."
                : "Esta sessão já tem uma evolução registrada; nada foi duplicado. Consulte-a no prontuário do paciente."}
            </p>
            <div className="evf-done__actions">
              {saved ? (
                <button
                  type="button"
                  className="ds-btn ds-btn--primary"
                  onClick={() => navigate(`/alunos/${session.studentId}/prontuario`)}
                >
                  Ver prontuário
                </button>
              ) : (
                <button
                  type="button"
                  className="ds-btn ds-btn--primary"
                  onClick={() =>
                    navigate(
                      outcome.evolutionId
                        ? `/evolucao/${outcome.evolutionId}`
                        : `/alunos/${session.studentId}/prontuario`
                    )
                  }
                >
                  Ver evolução registrada
                </button>
              )}
              <button
                type="button"
                className="ds-btn ds-btn--secondary"
                onClick={() => navigate("/home")}
              >
                Voltar ao início
              </button>
            </div>
          </section>
        </>
      );
    } else {
      body = (
        <>
          {header(subtitle)}
          <form className="evf-form" onSubmit={onSubmit} noValidate ref={formRef}>
            <section className="ds-card evf-card evf-plan-card">
              {plan ? (
                <div className="evf-plan-card__text">
                  <h2 className="evf-plan-card__title">
                    {plan.type} · {plan.title}
                  </h2>
                  <p className="evf-plan-card__desc">
                    {planCardDescription(session.durationMinutes, values.criteria.length)}
                  </p>
                </div>
              ) : (
                <>
                  <div className="evf-plan-card__text">
                    <h2 className="evf-plan-card__title">Sessão sem plano</h2>
                    <p className="evf-plan-card__desc">
                      Os critérios vêm do PE da sessão ou, sem PE, do PDI ativo. Crie um PE para
                      medir critérios nesta sessão.
                    </p>
                  </div>
                  <button type="button" className="ds-btn ds-btn--secondary" onClick={goCreatePlan}>
                    Criar PE
                  </button>
                </>
              )}
            </section>

            <SessionActivitiesBlock results={context.activityResults} />

            <EvolutionForm
              values={values}
              onChange={setValues}
              errors={errors}
              sessionId={sessionId}
              planType={plan ? plan.type : undefined}
              showCriteria={Boolean(plan)}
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
                  onClick={() => leave()}
                  disabled={sending}
                >
                  Cancelar
                </button>
                <button type="submit" className="ds-btn ds-btn--primary" disabled={sending}>
                  {sending ? "Salvando..." : "Salvar e atualizar prontuário"}
                </button>
              </div>
            </div>
          </form>
        </>
      );
    }
  }

  return (
    <div className="ds-page evf-page">
      <Navbar activePage="resources" />
      <main className="ds-container ds-container--narrow">{body}</main>
    </div>
  );
}
