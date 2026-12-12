// Plan detail /planos/:planId (gap-e1-3 §2.9 "Detail" + "Suggestions").
// Works from a cold load with only the id (notifications, pendings, evolution screens).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import Modal from "../../components/ui/Modal";
import StatusBadge from "../../components/ui/StatusBadge";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { getApiError, messageFor } from "../../api/client";
import {
  acceptPlanSuggestion,
  closePlan,
  createPlanReview,
  dismissPlanSuggestion,
  findStudentForPlans,
  generatePlanSuggestions,
  getPlan,
  listPlanReviews,
  listPlanSuggestions,
  updateGoalStatus,
  updatePlan,
} from "../../api/plans";
import { addDaysDateOnly, formatDate, formatDateTime, isDateOnly, todayDateOnly } from "../../lib/dates";
import {
  GOAL_STATUS_OPTIONS,
  GOAL_STATUS_TONES,
  MAX_REVIEW_NOTE,
  PLAN_WRITE_ERRORS,
  SUGGESTION_ERRORS,
  formatValidity,
  goalStatusLabel,
  isValidDateOnly,
  isWithin,
  planRoutes,
  suggestionChangeLabel,
} from "../../features/plans/planUtils";
import PlanForm, { planToFormValue, toGoalsPayload, validatePlanForm } from "../../features/plans/PlanForm";
import { PlanProgress, PlanStatusBadge, PlanTypeBadge } from "../../features/plans/PlanBits";
import "./planDetail.css";

const MAX_VISIBLE_SUGGESTIONS = 3;
const REVIEW_DATE_ERROR = "A próxima revisão deve ficar dentro da vigência do plano.";
const NOTE_ERROR = "A nota deve ter entre 1 e 2000 caracteres.";

const SparkIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    <path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
  </svg>
);

function sortedGoals(plan) {
  return [...((plan && plan.goals) || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function sameForm(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/* ------------------------------------------------------------------ */
/* Goals                                                               */
/* ------------------------------------------------------------------ */
function GoalsCard({ plan, editable, savingGoalId, onChangeStatus }) {
  const goals = sortedGoals(plan);
  return (
    <section className="ds-card plans-detail-card" aria-labelledby="plans-detail-goals-title">
      <h2 id="plans-detail-goals-title" className="ds-section-title">Metas</h2>
      {goals.length === 0 ? (
        <p className="ds-text-muted">Este plano não tem metas.</p>
      ) : (
        <ol className="plans-detail-goals">
          {goals.map((g, i) => {
            const n = i + 1;
            const muted = g.status === "DISCONTINUED";
            const selectId = `plans-detail-goal-${g.id}`;
            return (
              <li key={g.id} className={`plans-detail-goal${muted ? " is-muted" : ""}`}>
                <span className="plans-detail-goal__num" aria-hidden="true">{n}</span>
                <div className="plans-detail-goal__body">
                  <p className="plans-detail-goal__desc">{g.description}</p>
                  {g.successCriterion && (
                    <p className="plans-detail-goal__crit">Critério: {g.successCriterion}</p>
                  )}
                  {g.status === "ACHIEVED" && g.achievedAt && (
                    <p className="plans-detail-goal__crit">Atingida em {formatDate(g.achievedAt)}</p>
                  )}
                </div>
                <div className="plans-detail-goal__status">
                  {editable ? (
                    <>
                      <label className="ds-sr-only" htmlFor={selectId}>{`Status da meta ${n}`}</label>
                      <select
                        id={selectId}
                        className="ds-select"
                        value={g.status}
                        disabled={savingGoalId === g.id}
                        onChange={(e) => onChangeStatus(g, e.target.value)}
                      >
                        {GOAL_STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{goalStatusLabel(s)}</option>
                        ))}
                      </select>
                    </>
                  ) : (
                    <StatusBadge tone={GOAL_STATUS_TONES[g.status] || "neutral"}>
                      {goalStatusLabel(g.status)}
                    </StatusBadge>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Edit card                                                           */
/* ------------------------------------------------------------------ */
function EditCard({ plan, onSaved, onClose, onNotEditable }) {
  const confirm = useConfirm();
  const toast = useToast();
  const initial = useMemo(
    () => ({
      form: planToFormValue(plan),
      endDate: plan.endDate || "",
      nextReviewDate: plan.nextReviewDate || "",
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [form, setForm] = useState(initial.form);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [nextReview, setNextReview] = useState(initial.nextReviewDate);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");

  const isPdi = plan.type === "PDI";
  const dirty =
    !sameForm(form, initial.form) || endDate !== initial.endDate || nextReview !== initial.nextReviewDate;
  const protectedIds = (plan.goals || []).filter((g) => g.status === "ACHIEVED").map((g) => g.id);
  const minEnd = addDaysDateOnly(plan.startDate, 1);

  const errors = useMemo(() => {
    const e = validatePlanForm(form);
    if (isPdi) {
      if (!isValidDateOnly(endDate) || endDate <= plan.startDate) {
        e.endDate = "A data final deve ser posterior ao início.";
      }
    }
    const effectiveEnd = isPdi ? endDate : plan.endDate;
    if (nextReview && !isWithin(nextReview, plan.startDate, effectiveEnd)) {
      e.nextReview = REVIEW_DATE_ERROR;
    }
    return e;
  }, [form, endDate, nextReview, isPdi, plan.startDate, plan.endDate]);

  const cancel = async () => {
    if (dirty) {
      const ok = await confirm({
        title: "Descartar alterações?",
        message: "As alterações não salvas serão perdidas.",
        confirmLabel: "Descartar",
        cancelLabel: "Continuar editando",
        tone: "danger",
      });
      if (!ok) return;
    }
    onClose();
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    setSubmitted(true);
    setServerError("");
    if (Object.keys(errors).length > 0) return;

    const notes = form.professionalNotes.trim();
    const body = {
      title: form.title.trim(),
      generalObjective: form.generalObjective.trim(),
      goals: toGoalsPayload(form.goals, { withIds: true }),
    };
    if (notes) body.professionalNotes = notes;
    else if (plan.professionalNotes) body.professionalNotes = null;
    if (nextReview) body.nextReviewDate = nextReview;
    else if (plan.nextReviewDate) body.nextReviewDate = null;
    if (isPdi && endDate !== plan.endDate) body.endDate = endDate;

    setSaving(true);
    try {
      const updated = await updatePlan(plan.id, body);
      toast.success("Plano atualizado");
      onSaved(updated);
    } catch (err) {
      const apiErr = getApiError(err);
      setServerError(messageFor(err, PLAN_WRITE_ERRORS));
      if (apiErr.code === "PLAN_NOT_EDITABLE") onNotEditable();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="ds-card plans-detail-card plans-detail-edit" onSubmit={submit} noValidate aria-labelledby="plans-detail-edit-title">
      <h2 id="plans-detail-edit-title" className="ds-section-title">Editar plano</h2>
      <PlanForm
        idPrefix="plans-edit"
        value={form}
        onChange={setForm}
        errors={submitted ? errors : {}}
        protectedGoalIds={protectedIds}
        disabled={saving}
      >
        {isPdi && (
          <div className="ds-field">
            <label className="ds-label" htmlFor="plans-edit-end">Fim da vigência</label>
            <input
              id="plans-edit-end"
              type="date"
              className="ds-input"
              value={endDate}
              min={minEnd}
              disabled={saving}
              aria-invalid={submitted && errors.endDate ? "true" : undefined}
              aria-describedby={submitted && errors.endDate ? "plans-edit-end-err" : undefined}
              onChange={(e) => setEndDate(e.target.value)}
            />
            {submitted && errors.endDate && (
              <p id="plans-edit-end-err" className="ds-field__error">{errors.endDate}</p>
            )}
          </div>
        )}
        <div className="ds-field">
          <label className="ds-label" htmlFor="plans-edit-review">Próxima revisão</label>
          <div className="plans-detail-date-row">
            <input
              id="plans-edit-review"
              type="date"
              className="ds-input"
              value={nextReview}
              min={plan.startDate}
              max={isPdi ? endDate || plan.endDate : plan.endDate}
              disabled={saving}
              aria-invalid={submitted && errors.nextReview ? "true" : undefined}
              aria-describedby={`plans-edit-review-hint${submitted && errors.nextReview ? " plans-edit-review-err" : ""}`}
              onChange={(e) => setNextReview(e.target.value)}
            />
            {nextReview && (
              <button type="button" className="ds-btn ds-btn--ghost" disabled={saving} onClick={() => setNextReview("")}>
                Limpar
              </button>
            )}
          </div>
          <p id="plans-edit-review-hint" className="ds-field__hint">Deixe em branco para remover a data.</p>
          {submitted && errors.nextReview && (
            <p id="plans-edit-review-err" className="ds-field__error">{errors.nextReview}</p>
          )}
        </div>
      </PlanForm>

      {serverError && <p className="plans-detail-alert" role="alert">{serverError}</p>}

      <div className="ds-action-bar">
        <button type="button" className="ds-btn ds-btn--secondary" onClick={cancel} disabled={saving}>
          Cancelar edição
        </button>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={saving}>
          {saving ? "Salvando..." : "Salvar alterações"}
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Review card                                                         */
/* ------------------------------------------------------------------ */
function ReviewCard({ plan, onSaved, onClose, onNotEditable }) {
  const confirm = useConfirm();
  const toast = useToast();
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");

  const trimmed = note.trim();
  const noteError = trimmed.length < 1 || trimmed.length > MAX_REVIEW_NOTE ? NOTE_ERROR : "";
  const dateError = date && !isWithin(date, plan.startDate, plan.endDate) ? REVIEW_DATE_ERROR : "";
  const dirty = note !== "" || date !== "";

  const cancel = async () => {
    if (dirty) {
      const ok = await confirm({
        title: "Descartar revisão?",
        message: "O que você escreveu será perdido.",
        confirmLabel: "Descartar",
        cancelLabel: "Continuar editando",
        tone: "danger",
      });
      if (!ok) return;
    }
    onClose();
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    setSubmitted(true);
    setServerError("");
    if (noteError || dateError) return;
    setSaving(true);
    try {
      await createPlanReview(plan.id, { note: trimmed, ...(date ? { nextReviewDate: date } : {}) });
      toast.success("Revisão registrada");
      onSaved();
    } catch (err) {
      const apiErr = getApiError(err);
      setServerError(messageFor(err, PLAN_WRITE_ERRORS));
      if (apiErr.code === "PLAN_NOT_EDITABLE") onNotEditable();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="ds-card plans-detail-card" onSubmit={submit} noValidate aria-labelledby="plans-detail-review-title">
      <h2 id="plans-detail-review-title" className="ds-section-title">Registrar revisão</h2>
      <div className="ds-stack">
        <div className="ds-field">
          <label className="ds-label" htmlFor="plans-review-note">Nota da revisão</label>
          <textarea
            id="plans-review-note"
            className="ds-textarea"
            rows={5}
            value={note}
            disabled={saving}
            maxLength={MAX_REVIEW_NOTE + 200}
            aria-invalid={submitted && noteError ? "true" : undefined}
            aria-describedby={`plans-review-count${submitted && noteError ? " plans-review-note-err" : ""}`}
            onChange={(e) => setNote(e.target.value)}
          />
          <p id="plans-review-count" className="ds-field__hint plans-detail-count">
            {trimmed.length}/{MAX_REVIEW_NOTE}
          </p>
          {submitted && noteError && (
            <p id="plans-review-note-err" className="ds-field__error">{noteError}</p>
          )}
        </div>
        <div className="ds-field">
          <label className="ds-label" htmlFor="plans-review-date">Próxima revisão (opcional)</label>
          <div className="plans-detail-date-row">
            <input
              id="plans-review-date"
              type="date"
              className="ds-input"
              value={date}
              min={plan.startDate}
              max={plan.endDate}
              disabled={saving}
              aria-invalid={submitted && dateError ? "true" : undefined}
              aria-describedby={submitted && dateError ? "plans-review-date-err" : undefined}
              onChange={(e) => setDate(e.target.value)}
            />
            {date && (
              <button type="button" className="ds-btn ds-btn--ghost" disabled={saving} onClick={() => setDate("")}>
                Limpar
              </button>
            )}
          </div>
          {submitted && dateError && (
            <p id="plans-review-date-err" className="ds-field__error">{dateError}</p>
          )}
        </div>
      </div>

      {serverError && <p className="plans-detail-alert" role="alert">{serverError}</p>}

      <div className="ds-action-bar">
        <button type="button" className="ds-btn ds-btn--secondary" onClick={cancel} disabled={saving}>
          Cancelar revisão
        </button>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={saving}>
          {saving ? "Salvando..." : "Salvar revisão"}
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Close dialog                                                        */
/* ------------------------------------------------------------------ */
function CloseDialog({ open, busy, error, onCancel, onConfirm }) {
  const [choice, setChoice] = useState("");
  useEffect(() => {
    if (open) setChoice("");
  }, [open]);

  const footer = (
    <>
      <button type="button" className="ds-btn ds-btn--secondary" onClick={onCancel} disabled={busy}>
        Voltar
      </button>
      <button type="button" className="ds-btn ds-btn--danger" disabled={!choice || busy} onClick={() => onConfirm(choice)}>
        {busy ? "Aguarde..." : "Confirmar"}
      </button>
    </>
  );

  return (
    <Modal open={open} onClose={() => !busy && onCancel()} title="Encerrar plano?" size="sm" footer={footer} dismissible={!busy}>
      <p className="ds-text-muted plans-detail-close__text">Não é possível reabrir o plano.</p>
      <fieldset className="plans-detail-close__group">
        <legend className="plans-detail-close__legend">Como o plano terminou?</legend>
        {[
          ["COMPLETED", "Concluído"],
          ["CANCELLED", "Cancelado"],
        ].map(([value, label]) => (
          <label key={value} className={`plans-detail-radio${choice === value ? " is-checked" : ""}`}>
            <input
              type="radio"
              name="plans-close-status"
              value={value}
              checked={choice === value}
              disabled={busy}
              onChange={() => setChoice(value)}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      {error && <p className="plans-detail-alert" role="alert">{error}</p>}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function PlanDetailPage() {
  const { planId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [plan, setPlan] = useState(null);
  const [loadState, setLoadState] = useState("loading"); // loading | ready | notfound | forbidden | error
  const [student, setStudent] = useState(null);
  const [reviews, setReviews] = useState({ status: "loading", items: [] });
  const [suggestions, setSuggestions] = useState({ status: "loading", items: [] });
  const [mode, setMode] = useState(null); // null | "edit" | "review"
  const [savingGoalId, setSavingGoalId] = useState(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState("");
  const [gen, setGen] = useState({ running: false, error: "", empty: false, closed: false });
  const [busySug, setBusySug] = useState(null);
  const alive = useRef(true);
  const planIdRef = useRef(planId);
  planIdRef.current = planId;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const loadReviews = useCallback(async () => {
    try {
      const items = await listPlanReviews(planId);
      if (alive.current && planIdRef.current === planId) setReviews({ status: "ready", items });
    } catch {
      if (alive.current && planIdRef.current === planId) setReviews({ status: "error", items: [] });
    }
  }, [planId]);

  const loadSuggestions = useCallback(async () => {
    try {
      const all = await listPlanSuggestions("PENDING");
      if (alive.current && planIdRef.current === planId) {
        setSuggestions({ status: "ready", items: all.filter((s) => s.planId === planId || (plan && s.planId === plan.id)) });
      }
    } catch {
      if (alive.current && planIdRef.current === planId) setSuggestions({ status: "error", items: [] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, plan && plan.id]);

  const loadStudent = useCallback(async (studentId) => {
    try {
      const s = await findStudentForPlans(studentId);
      if (alive.current) setStudent(s);
    } catch {
      if (alive.current) setStudent(null);
    }
  }, []);

  const load = useCallback(async () => {
    setLoadState("loading");
    setPlan(null);
    setStudent(null);
    setMode(null);
    setGen({ running: false, error: "", empty: false, closed: false });
    setReviews({ status: "loading", items: [] });
    setSuggestions({ status: "loading", items: [] });
    try {
      const p = await getPlan(planId);
      if (!alive.current || planIdRef.current !== planId) return;
      setPlan(p);
      setLoadState("ready");
      loadStudent(p.studentId);
      loadReviews();
      listPlanSuggestions("PENDING")
        .then((all) => {
          if (alive.current && planIdRef.current === planId) {
            setSuggestions({ status: "ready", items: all.filter((s) => s.planId === p.id) });
          }
        })
        .catch(() => {
          if (alive.current && planIdRef.current === planId) setSuggestions({ status: "error", items: [] });
        });
    } catch (err) {
      if (!alive.current || planIdRef.current !== planId) return;
      const status = getApiError(err).status;
      setLoadState(status === 404 ? "notfound" : status === 403 ? "forbidden" : "error");
    }
  }, [planId, loadStudent, loadReviews]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!plan) return undefined;
    const previous = document.title;
    document.title = `${plan.title} · Plano`;
    return () => {
      document.title = previous;
    };
  }, [plan]);

  const goBack = () => {
    if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate("/planos");
  };

  // Silent refresh of the plan only (after PLAN_NOT_EDITABLE etc.).
  const refreshPlan = useCallback(async () => {
    try {
      const p = await getPlan(planId);
      if (alive.current) setPlan(p);
    } catch {
      /* keep what we have */
    }
  }, [planId]);

  const patientName = (student && student.name) || "Paciente";
  const active = plan && plan.status === "ACTIVE";

  /* ---- goals ---- */
  const changeGoalStatus = async (goal, status) => {
    if (status === goal.status || savingGoalId) return;
    setSavingGoalId(goal.id);
    try {
      const updated = await updateGoalStatus(plan.id, goal.id, status);
      if (alive.current) setPlan(updated);
    } catch (err) {
      toast.error(messageFor(err, PLAN_WRITE_ERRORS));
      if (getApiError(err).code === "PLAN_NOT_EDITABLE") refreshPlan();
    } finally {
      if (alive.current) setSavingGoalId(null);
    }
  };

  /* ---- close ---- */
  const confirmClose = async (status) => {
    setClosing(true);
    setCloseError("");
    try {
      const updated = await closePlan(plan.id, status);
      if (!alive.current) return;
      setPlan(updated);
      setCloseOpen(false);
      setMode(null);
      setSuggestions({ status: "loading", items: [] });
      loadSuggestions();
      toast.success("Plano encerrado");
    } catch (err) {
      setCloseError(messageFor(err, PLAN_WRITE_ERRORS));
      if (getApiError(err).code === "PLAN_NOT_EDITABLE") refreshPlan();
    } finally {
      if (alive.current) setClosing(false);
    }
  };

  /* ---- suggestions ---- */
  const askSuggestions = async () => {
    if (gen.running) return;
    setGen({ running: true, error: "", empty: false, closed: false });
    try {
      const created = await generatePlanSuggestions(plan.id);
      if (!alive.current) return;
      if (created.length === 0) {
        setGen({ running: false, error: "", empty: true, closed: false });
      } else {
        setGen({ running: false, error: "", empty: false, closed: false });
        toast.success(created.length === 1 ? "1 sugestão nova" : `${created.length} sugestões novas`);
        loadSuggestions();
      }
    } catch (err) {
      if (!alive.current) return;
      if (getApiError(err).code === "PLAN_NOT_EDITABLE") {
        setGen({ running: false, error: PLAN_WRITE_ERRORS.PLAN_NOT_EDITABLE, empty: false, closed: true });
        refreshPlan();
      } else {
        setGen({
          running: false,
          error: "Não foi possível gerar sugestões agora. Tente de novo.",
          empty: false,
          closed: false,
        });
      }
    }
  };

  const removeSuggestion = (id) =>
    setSuggestions((s) => ({ ...s, items: s.items.filter((x) => x.id !== id) }));

  const handleSuggestionError = (err, id) => {
    const code = getApiError(err).code;
    if (code === "SUGGESTION_NOT_APPLICABLE") {
      toast.info(SUGGESTION_ERRORS.SUGGESTION_NOT_APPLICABLE);
      removeSuggestion(id);
    } else if (code === "SUGGESTION_ALREADY_RESOLVED") {
      toast.info(SUGGESTION_ERRORS.SUGGESTION_ALREADY_RESOLVED);
      loadSuggestions();
    } else {
      toast.error(messageFor(err, SUGGESTION_ERRORS));
      if (code === "PLAN_NOT_EDITABLE") refreshPlan();
    }
  };

  const acceptSuggestion = async (s) => {
    if (busySug) return;
    setBusySug(s.id);
    try {
      const updated = await acceptPlanSuggestion(s.id);
      if (!alive.current) return;
      setPlan(updated);
      removeSuggestion(s.id);
      toast.success("Sugestão aceita");
    } catch (err) {
      handleSuggestionError(err, s.id);
    } finally {
      if (alive.current) setBusySug(null);
    }
  };

  const dismissSuggestion = async (s) => {
    if (busySug) return;
    setBusySug(s.id);
    try {
      await dismissPlanSuggestion(s.id);
      if (!alive.current) return;
      removeSuggestion(s.id);
      toast.success("Sugestão descartada");
    } catch (err) {
      handleSuggestionError(err, s.id);
    } finally {
      if (alive.current) setBusySug(null);
    }
  };

  /* ---- render: non-ready states ---- */
  const backLink = (
    <button type="button" className="ds-back-link" onClick={goBack}>
      <BackChevronIcon />
      Voltar
    </button>
  );

  if (loadState !== "ready") {
    let body;
    if (loadState === "loading") body = <LoadingState message="Carregando plano..." />;
    else if (loadState === "notfound")
      body = <EmptyState title="Plano não encontrado" actions={<button type="button" className="ds-btn ds-btn--primary" onClick={goBack}>Voltar</button>} />;
    else if (loadState === "forbidden")
      body = (
        <EmptyState
          title="Sem acesso a este plano"
          text="Você não acompanha mais este paciente ou o plano é de outra pessoa."
          actions={<button type="button" className="ds-btn ds-btn--primary" onClick={goBack}>Voltar</button>}
        />
      );
    else body = <ErrorState message="Não foi possível carregar o plano." onRetry={load} retryLabel="Tentar de novo" />;
    return (
      <div className="ds-page plans-detail-page">
        <Navbar activePage="resources" />
        <main className="ds-container">
          {loadState !== "loading" && (
            <header className="ds-page-header">
              <div className="ds-page-header__text">{backLink}</div>
            </header>
          )}
          {body}
        </main>
      </div>
    );
  }

  const overdue = active && plan.nextReviewDate && plan.nextReviewDate < todayDateOnly();
  const visibleSuggestions = suggestions.items.slice(0, MAX_VISIBLE_SUGGESTIONS);
  const anyMode = mode !== null;
  const notEditable = () => {
    setMode(null);
    refreshPlan();
  };

  return (
    <div className="ds-page plans-detail-page">
      <Navbar activePage="resources" />
      <main className="ds-container">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            {backLink}
            <h1 className="ds-page-header__title plans-detail-title">{plan.title}</h1>
            <p className="ds-page-header__subtitle plans-detail-subtitle">
              {plan.type === "PE" ? "PE da sessão" : "PDI"} ·{" "}
              <Link className="ds-link" to={`/alunos/${encodeURIComponent(plan.studentId)}`}>{patientName}</Link>
            </p>
          </div>
          {active && (
            <div className="ds-page-header__actions">
              <button type="button" className="ds-btn ds-btn--secondary" disabled={anyMode} onClick={() => setMode("edit")}>
                Editar plano
              </button>
              <button type="button" className="ds-btn ds-btn--secondary" disabled={anyMode} onClick={() => setMode("review")}>
                Registrar revisão
              </button>
              <button type="button" className="ds-btn ds-btn--danger-soft" disabled={anyMode} onClick={() => { setCloseError(""); setCloseOpen(true); }}>
                Encerrar plano
              </button>
            </div>
          )}
        </header>

        <div className="ds-split plans-detail-split">
          <div className="plans-detail-main">
            {mode === "review" && active && (
              <ReviewCard
                plan={plan}
                onClose={() => setMode(null)}
                onNotEditable={notEditable}
                onSaved={() => {
                  setMode(null);
                  refreshPlan();
                  loadReviews();
                }}
              />
            )}

            {mode === "edit" && active ? (
              <EditCard
                plan={plan}
                onClose={() => setMode(null)}
                onNotEditable={notEditable}
                onSaved={(updated) => {
                  setPlan(updated);
                  setMode(null);
                }}
              />
            ) : (
              <>
                <section className="ds-card plans-detail-card" aria-label="Resumo do plano">
                  <div className="plans-detail-badges">
                    <PlanTypeBadge type={plan.type} />
                    <PlanStatusBadge status={plan.status} />
                    {overdue && <StatusBadge tone="warning">Revisão vencida</StatusBadge>}
                  </div>
                  <ul className="plans-detail-facts">
                    <li>
                      {plan.type === "PE" ? "Data da sessão" : "Vigência"}: {formatValidity(plan)}
                    </li>
                    {plan.nextReviewDate && isDateOnly(plan.nextReviewDate) && (
                      <li>Próxima revisão: {formatDate(plan.nextReviewDate)}</li>
                    )}
                    {plan.closedAt && <li>Encerrado em {formatDate(plan.closedAt)}</li>}
                    {plan.authorName && <li>por {plan.authorName}</li>}
                    {plan.type === "PE" && plan.parentPlanId && (
                      <li>
                        <Link className="ds-link" to={planRoutes.detail(plan.parentPlanId)}>PDI de referência</Link>
                      </li>
                    )}
                  </ul>
                  {student && student.status === "ARCHIVED" && (
                    <p className="plans-detail-note ds-text-muted">Paciente arquivado.</p>
                  )}
                  <PlanProgress plan={plan} />
                  <div className="plans-detail-text">
                    <h3 className="plans-detail-label">Objetivo geral</h3>
                    <p className="plans-detail-prose">{plan.generalObjective}</p>
                  </div>
                  {plan.professionalNotes && (
                    <div className="plans-detail-text">
                      <h3 className="plans-detail-label">Notas do profissional</h3>
                      <p className="plans-detail-prose">{plan.professionalNotes}</p>
                    </div>
                  )}
                </section>

                <GoalsCard plan={plan} editable={active} savingGoalId={savingGoalId} onChangeStatus={changeGoalStatus} />
              </>
            )}
          </div>

          <aside className="plans-detail-aside">
            {active && (
              <section className="ds-card plans-detail-card" aria-labelledby="plans-detail-sug-title">
                <h2 id="plans-detail-sug-title" className="ds-section-title">Sugestões da IA</h2>
                <button
                  type="button"
                  className="ds-btn ds-btn--secondary plans-detail-sug__ask"
                  disabled={gen.running}
                  onClick={askSuggestions}
                >
                  <SparkIcon />
                  {gen.error && !gen.closed ? "Tentar de novo" : "Pedir sugestões da IA"}
                </button>
                <div className="plans-detail-live" aria-live="polite">
                  {gen.running && (
                    <div className="plans-detail-running">
                      <span className="plans-detail-spinner" aria-hidden="true" />
                      <div>
                        <p className="plans-detail-running__title">Gerando sugestões…</p>
                        <p className="ds-text-muted plans-detail-running__hint">Isso pode levar até um minuto.</p>
                      </div>
                    </div>
                  )}
                  {!gen.running && gen.empty && (
                    <p className="ds-text-muted plans-detail-note">Sem sugestões novas para este plano</p>
                  )}
                </div>
                {gen.error && <p className="plans-detail-alert" role="alert">{gen.error}</p>}

                {suggestions.status === "error" && (
                  <div className="plans-detail-section-error" role="alert">
                    <p>Não foi possível carregar as sugestões.</p>
                    <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={loadSuggestions}>
                      Tentar de novo
                    </button>
                  </div>
                )}
                {visibleSuggestions.length > 0 && (
                  <ul className="plans-detail-sugs">
                    {visibleSuggestions.map((s) => (
                      <li key={s.id} className="plans-detail-sug">
                        {s.text && <p className="plans-detail-sug__text">{s.text}</p>}
                        <p className="plans-detail-sug__change">{suggestionChangeLabel(s, plan)}</p>
                        <div className="plans-detail-sug__actions">
                          <button
                            type="button"
                            className="ds-btn ds-btn--primary ds-btn--sm"
                            disabled={busySug === s.id}
                            onClick={() => acceptSuggestion(s)}
                          >
                            Aceitar
                          </button>
                          <button
                            type="button"
                            className="ds-btn ds-btn--secondary ds-btn--sm"
                            disabled={busySug === s.id}
                            onClick={() => dismissSuggestion(s)}
                          >
                            Descartar
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <Link className="ds-link plans-detail-sug__all" to={planRoutes.suggestions()}>
                  Ver todas as sugestões
                </Link>
              </section>
            )}

            <section className="ds-card plans-detail-card" aria-labelledby="plans-detail-rev-title">
              <h2 id="plans-detail-rev-title" className="ds-section-title">Revisões</h2>
              {reviews.status === "loading" && <p className="ds-text-muted">Carregando revisões...</p>}
              {reviews.status === "error" && (
                <div className="plans-detail-section-error" role="alert">
                  <p>Não foi possível carregar as revisões.</p>
                  <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={loadReviews}>
                    Tentar de novo
                  </button>
                </div>
              )}
              {reviews.status === "ready" && reviews.items.length === 0 && (
                <p className="ds-text-muted">Nenhuma revisão registrada.</p>
              )}
              {reviews.status === "ready" && reviews.items.length > 0 && (
                <ul className="plans-detail-reviews">
                  {reviews.items.map((r) => (
                    <li key={r.id} className="plans-detail-review">
                      <p className="plans-detail-review__date">{formatDateTime(r.reviewedAt) || formatDate(r.reviewedAt)}</p>
                      <p className="plans-detail-review__note">{r.note}</p>
                      {r.nextReviewDate && (
                        <p className="plans-detail-review__next">Próxima revisão: {formatDate(r.nextReviewDate)}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </main>

      <CloseDialog
        open={closeOpen}
        busy={closing}
        error={closeError}
        onCancel={() => setCloseOpen(false)}
        onConfirm={confirmClose}
      />
    </div>
  );
}
