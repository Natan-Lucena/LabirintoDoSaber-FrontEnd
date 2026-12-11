// /planos/novo — generate a PDI / PE draft with AI, edit it and save it (gap-e1-3 §2.9).
// The leave-guard is hand made: the app uses <BrowserRouter>, so useBlocker is unavailable.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import StatusBadge from "../../components/ui/StatusBadge";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/Toast";
import {
  createPlan,
  findStudentForPlans,
  generatePlanDraft,
  getActivePdi,
  listAnsweredAnamneseTemplates,
  listStudentsForPlans,
} from "../../api/plans";
import { getApiError } from "../../api/client";
import PlanForm, {
  draftToFormValue,
  toGoalsPayload,
  validatePlanForm,
} from "../../features/plans/PlanForm";
import {
  MAX_DIFFICULTIES,
  MAX_FOCUS,
  isValidDateOnly,
  planRoutes,
  planShareText,
} from "../../features/plans/planUtils";
import { formatDate, todayDateOnly } from "../../lib/dates";
import { shareText } from "../../lib/share";
import "./newPlan.css";

const ARCHIVED_MESSAGE = "Este paciente está arquivado. Reative-o para criar novos registros.";
const NO_ACCESS_MESSAGE = "Você não tem acesso a este paciente.";

const SAVE_REVIEW_CODES = new Set([
  "PLAN_WITHOUT_GOALS",
  "TOO_MANY_GOALS",
  "SESSION_DATE_REQUIRED",
  "INVALID_FIELDS_FOR_PDI",
  "INVALID_DATES",
  "INVALID_PARENT_PLAN",
  "INVALID_APPOINTMENT",
]);

function generateErrorMessage(err) {
  const e = getApiError(err);
  if (e.isTimeout) return "A geração demorou mais que o esperado. Tente de novo.";
  if (e.code === "AI_GENERATION_FAILED" || e.code === "AI_INVALID_OUTPUT") {
    return "Não foi possível gerar agora. Tente de novo em instantes.";
  }
  if (e.code === "STUDENT_ARCHIVED") return ARCHIVED_MESSAGE;
  if (e.status === 403) return NO_ACCESS_MESSAGE;
  return "Não foi possível gerar o planejamento. Verifique os dados e tente de novo.";
}

function saveErrorInfo(err) {
  const e = getApiError(err);
  if (e.status === 409 && e.code === "ACTIVE_PDI_ALREADY_EXISTS") {
    return {
      message: "Este paciente já tem um PDI ativo.",
      activePlanId: e.data && e.data.activePlanId,
    };
  }
  if (e.code === "STUDENT_ARCHIVED") return { message: ARCHIVED_MESSAGE };
  if (e.status === 403) return { message: NO_ACCESS_MESSAGE };
  if (SAVE_REVIEW_CODES.has(e.code) || e.status === 400 || e.isValidation) {
    return { message: "Revise os campos e as datas do plano." };
  }
  return { message: "Não foi possível salvar o plano. Tente novamente." };
}

function SparkleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
      <path d="M19 15l.7 1.8L21.5 17.5l-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z" />
    </svg>
  );
}

function parseType(v) {
  return v === "PE" ? "PE" : "PDI";
}

export default function NewPlanPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const confirm = useConfirm();
  const toast = useToast();

  const queryStudentId = searchParams.get("studentId") || "";
  const querySessionDate = searchParams.get("sessionDate") || "";
  const appointmentId = searchParams.get("appointmentId") || "";
  const returnTo =
    location.state && typeof location.state.returnTo === "string" && location.state.returnTo.startsWith("/")
      ? location.state.returnTo
      : "";

  // ---- patients
  const [students, setStudents] = useState({ status: "loading", list: [], error: false });
  const [extraStudent, setExtraStudent] = useState({ status: "idle", student: null });
  const [studentId, setStudentId] = useState(queryStudentId);
  const [fromQuery, setFromQuery] = useState(!!queryStudentId);

  // ---- form
  const [type, setType] = useState(parseType(searchParams.get("type")));
  const [focus, setFocus] = useState("");
  const [diffs, setDiffs] = useState(null); // null = all pre-selected
  const [durationMonths, setDurationMonths] = useState(3);
  const [sessionDate, setSessionDate] = useState(
    isValidDateOnly(querySessionDate) ? querySessionDate : todayDateOnly()
  );
  const [templateId, setTemplateId] = useState("");
  const [templates, setTemplates] = useState([]);
  const [parent, setParent] = useState({ status: "idle", plan: null });

  // ---- generation
  const [gen, setGen] = useState({ status: "idle", error: "" });
  const abortRef = useRef(null);
  const [lastInput, setLastInput] = useState(null);

  // ---- draft
  const [draft, setDraft] = useState(null);
  const [form, setForm] = useState(null);
  const [edited, setEdited] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const draftHeadingRef = useRef(null);
  const saveAlertRef = useRef(null);
  const draftRef = useRef(null);
  const editedRef = useRef(false);
  draftRef.current = draft;
  editedRef.current = edited;

  const confirmRef = useRef(confirm);
  confirmRef.current = confirm;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // ---- load patients
  const loadStudents = useCallback(() => {
    let alive = true;
    setStudents((s) => ({ ...s, status: "loading", error: false }));
    listStudentsForPlans()
      .then((list) => alive && setStudents({ status: "ready", list, error: false }))
      .catch(() => alive && setStudents({ status: "error", list: [], error: true }));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => loadStudents(), [loadStudents]);

  // Query patient not among the active ones: archived or unknown.
  useEffect(() => {
    if (students.status !== "ready" || !queryStudentId) return undefined;
    if (students.list.some((s) => s.id === queryStudentId)) return undefined;
    let alive = true;
    setExtraStudent({ status: "loading", student: null });
    findStudentForPlans(queryStudentId)
      .then((s) => alive && setExtraStudent({ status: "ready", student: s }))
      .catch(() => alive && setExtraStudent({ status: "ready", student: null }));
    return () => {
      alive = false;
    };
  }, [students, queryStudentId]);

  const student = useMemo(
    () => students.list.find((s) => s.id === studentId) || null,
    [students.list, studentId]
  );
  const archivedStudent =
    !student &&
    studentId === queryStudentId &&
    extraStudent.student &&
    extraStudent.student.status === "ARCHIVED"
      ? extraStudent.student
      : null;
  const resolvingStudent =
    !student && !!studentId && studentId === queryStudentId && extraStudent.status !== "ready" && !archivedStudent;

  // A query student that does not exist anywhere is treated as "no patient".
  useEffect(() => {
    if (
      studentId &&
      studentId === queryStudentId &&
      extraStudent.status === "ready" &&
      !extraStudent.student &&
      !students.list.some((s) => s.id === studentId)
    ) {
      setStudentId("");
      setFromQuery(false);
    }
  }, [studentId, queryStudentId, extraStudent, students.list]);

  const topics = useMemo(
    () => ((student && student.learningTopics) || []).slice(0, MAX_DIFFICULTIES),
    [student]
  );
  const selected = diffs === null ? topics : diffs.filter((d) => topics.includes(d));

  // ---- answered anamnese templates (failure just hides the field)
  useEffect(() => {
    setTemplates([]);
    if (!student) return undefined;
    let alive = true;
    listAnsweredAnamneseTemplates(student.id)
      .then((list) => alive && setTemplates(list.map((t) => ({ id: t.id, title: t.title || "Anamnese" }))))
      .catch(() => alive && setTemplates([]));
    return () => {
      alive = false;
    };
  }, [student]);

  // ---- active PDI (PE only)
  useEffect(() => {
    if (!student || type !== "PE") {
      setParent({ status: "idle", plan: null });
      return undefined;
    }
    let alive = true;
    setParent({ status: "loading", plan: null });
    getActivePdi(student.id)
      .then((plan) => alive && setParent({ status: "ready", plan }))
      .catch(() => alive && setParent({ status: "error", plan: null }));
    return () => {
      alive = false;
    };
  }, [student, type]);

  // ---- abort in-flight generation on unmount
  useEffect(
    () => () => {
      if (abortRef.current) abortRef.current.abort();
    },
    []
  );

  // ---- leaving with a draft
  const askDiscard = useCallback(
    () =>
      confirmRef.current({
        title: "Descartar o rascunho?",
        message: "As alterações não salvas serão perdidas.",
        confirmLabel: "Descartar",
        cancelLabel: "Continuar editando",
        tone: "danger",
      }),
    []
  );

  const hasDraft = !!draft;
  useEffect(() => {
    if (!hasDraft) return undefined;
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!a) return;
      if (a.target && a.target !== "_self") return;
      if (a.hasAttribute("download")) return;
      let url;
      try {
        url = new URL(a.href, window.location.href);
      } catch (_) {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname + url.search === window.location.pathname + window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      const dest = url.pathname + url.search + url.hash;
      askDiscard().then((ok) => {
        if (!ok) return;
        setDraft(null);
        navigateRef.current(dest);
      });
    };
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [hasDraft, askDiscard]);

  const goBack = async () => {
    if (draftRef.current) {
      const ok = await askDiscard();
      if (!ok) return;
      setDraft(null);
    }
    if (returnTo) navigate(returnTo);
    else if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate(queryStudentId ? `/alunos/${encodeURIComponent(queryStudentId)}` : planRoutes.hub());
  };

  // Any change to the generation form discards the draft (asking first when it was edited).
  const change = async (apply) => {
    if (draftRef.current) {
      if (editedRef.current) {
        const ok = await askDiscard();
        if (!ok) return;
      }
      setDraft(null);
      setForm(null);
      setEdited(false);
      setSubmitted(false);
      setSaveError(null);
    }
    setGen((g) => (g.status === "error" ? { status: "idle", error: "" } : g));
    apply();
  };

  const busy = gen.status === "loading";
  const focusTrim = focus.trim();
  const focusValid = focusTrim.length >= 1 && focusTrim.length <= MAX_FOCUS;
  const diffsValid = selected.length >= 1 && selected.length <= MAX_DIFFICULTIES;
  const peReady = type !== "PE" || (parent.status === "ready" && isValidDateOnly(sessionDate));
  const canGenerate = !!student && topics.length > 0 && focusValid && diffsValid && peReady && !busy;

  const runGenerate = async (input) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLastInput(input);
    setDraft(null);
    setForm(null);
    setEdited(false);
    setSubmitted(false);
    setSaveError(null);
    setGen({ status: "loading", error: "" });
    try {
      const result = await generatePlanDraft(input, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setDraft(result);
      setForm(draftToFormValue(result));
      setGen({ status: "idle", error: "" });
    } catch (err) {
      if (controller.signal.aborted || getApiError(err).isCanceled) {
        setGen({ status: "idle", error: "" });
        return;
      }
      setGen({ status: "error", error: generateErrorMessage(err) });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  const onGenerate = () => {
    if (!canGenerate) return;
    const input = {
      studentId: student.id,
      type,
      focus: focusTrim,
      consideredDifficulties: selected,
      ...(type === "PDI"
        ? { durationMonths }
        : { sessionDate, ...(parent.plan ? { parentPlanId: parent.plan.id } : {}) }),
      ...(templateId ? { includeAnamnesisTemplateId: templateId } : {}),
    };
    runGenerate(input);
  };

  const onCancel = () => {
    if (abortRef.current) abortRef.current.abort();
    setGen({ status: "idle", error: "" });
  };

  // Scroll the draft into view and focus its heading when it appears.
  useEffect(() => {
    if (!draft) return;
    const el = draftHeadingRef.current;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.focus({ preventScroll: true });
    }
  }, [draft]);

  // The save alert sits at the end of a long form: bring it into view.
  useEffect(() => {
    if (saveError && saveAlertRef.current) {
      saveAlertRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [saveError]);

  // ---- draft actions
  const errors = useMemo(() => (form ? validatePlanForm(form) : {}), [form]);

  const onShare = async () => {
    try {
      const result = await shareText({ title: form.title, text: planShareText(form) });
      if (result === "copied") toast.success("Texto copiado");
    } catch (_) {
      toast.error("Não foi possível compartilhar.");
    }
  };

  const focusFirstInvalid = (errs) => {
    const prefix = "plans-new";
    let target = null;
    if (errs.title) target = document.getElementById(`${prefix}-title`);
    else if (errs.generalObjective) target = document.getElementById(`${prefix}-objective`);
    else {
      const goalKey = Object.keys(errs).find((k) => k.startsWith("goal:"));
      if (goalKey) target = document.getElementById(`${prefix}-goal-${goalKey.slice(5)}`);
      else if (errs.goals) target = document.querySelector(".plans-form__add");
    }
    if (target) target.focus();
  };

  const onSave = async () => {
    if (!draft || !form || saving) return;
    const errs = validatePlanForm(form);
    if (Object.keys(errs).length > 0) {
      setSubmitted(true);
      focusFirstInvalid(errs);
      return;
    }
    const li = lastInput || {};
    const notes = form.professionalNotes.trim();
    const isPdi = draft.type === "PDI";
    const body = {
      studentId: li.studentId,
      type: draft.type,
      source: "AI",
      title: form.title.trim(),
      generalObjective: form.generalObjective.trim(),
      ...(notes ? { professionalNotes: notes } : {}),
      focus: li.focus,
      consideredDifficulties: li.consideredDifficulties,
      goals: toGoalsPayload(form.goals),
      ...(isPdi
        ? {
            startDate: draft.suggestedStartDate,
            endDate: draft.suggestedEndDate,
            ...(draft.suggestedNextReviewDate ? { nextReviewDate: draft.suggestedNextReviewDate } : {}),
          }
        : {
            sessionDate: li.sessionDate,
            ...(li.parentPlanId ? { parentPlanId: li.parentPlanId } : {}),
            ...(appointmentId ? { appointmentId } : {}),
          }),
    };
    setSaving(true);
    setSaveError(null);
    try {
      const plan = await createPlan(body);
      toast.success("Plano salvo");
      setDraft(null); // drops the leave-guard listeners
      navigate(returnTo || planRoutes.detail(plan.id), { replace: true });
    } catch (err) {
      setSaveError(saveErrorInfo(err));
      setSaving(false);
    }
  };

  // ---- render
  const subtitle = student ? student.name : "Planos com IA";

  const header = (
    <header className="ds-page-header">
      <div className="ds-page-header__text">
        <button type="button" className="ds-back-link" onClick={goBack}>
          <BackChevronIcon />
          <span>Voltar</span>
        </button>
        <h1 className="ds-page-header__title">Novo planejamento</h1>
        <p className="ds-page-header__subtitle">{subtitle}</p>
      </div>
    </header>
  );

  let body;
  if (students.status === "loading" || resolvingStudent) {
    body = <LoadingState message="Carregando pacientes..." />;
  } else if (students.status === "error") {
    body = (
      <ErrorState
        message="Não foi possível carregar os pacientes."
        onRetry={loadStudents}
        retryLabel="Tentar de novo"
      />
    );
  } else if (archivedStudent) {
    body = (
      <div className="ds-card plans-new-card plans-new-notice" role="status">
        <p className="plans-new-notice__text">{ARCHIVED_MESSAGE}</p>
        <Link className="ds-link" to={`/alunos/${encodeURIComponent(archivedStudent.id)}`}>
          Ver ficha do paciente
        </Link>
      </div>
    );
  } else if (!student) {
    body = (
      <div className="ds-card plans-new-card">
        <p className="plans-new-lead">Escolha o paciente para começar.</p>
        <div className="ds-field">
          <label className="ds-label" htmlFor="plans-new-student">Paciente</label>
          <select
            id="plans-new-student"
            className="ds-select"
            value=""
            onChange={(e) => {
              const id = e.target.value;
              if (!id) return;
              change(() => {
                setStudentId(id);
                setDiffs(null);
                setTemplateId("");
              });
            }}
          >
            <option value="">Selecione…</option>
            {students.list.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>
    );
  } else {
    const isPdi = type === "PDI";
    body = (
      <>
        <div className="ds-card plans-new-card">
          {fromQuery && (
            <div className="plans-new-patient">
              <span className="plans-new-patient__name">{student.name}</span>
              <button
                type="button"
                className="ds-btn ds-btn--ghost ds-btn--sm"
                disabled={busy}
                onClick={() =>
                  change(() => {
                    setFromQuery(false);
                    setStudentId("");
                    setDiffs(null);
                    setTemplateId("");
                  })
                }
              >
                Trocar
              </button>
            </div>
          )}
          {!fromQuery && (
            <div className="ds-field">
              <label className="ds-label" htmlFor="plans-new-student">Paciente</label>
              <select
                id="plans-new-student"
                className="ds-select"
                value={student.id}
                disabled={busy}
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id || id === student.id) return;
                  change(() => {
                    setStudentId(id);
                    setDiffs(null);
                    setTemplateId("");
                  });
                }}
              >
                {students.list.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="ds-field">
            <span className="ds-label" id="plans-new-type-label">Tipo de plano</span>
            <div className="ds-segmented plans-new-segmented" role="radiogroup" aria-labelledby="plans-new-type-label">
              {[
                ["PDI", "PDI"],
                ["PE", "PE da sessão"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={type === value}
                  className={`ds-segmented__item${type === value ? " is-active" : ""}`}
                  disabled={busy}
                  onClick={() => type !== value && change(() => setType(value))}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="ds-field">
            <label className="ds-label" htmlFor="plans-new-focus">Foco do planejamento</label>
            <textarea
              id="plans-new-focus"
              className="ds-textarea"
              rows={4}
              maxLength={MAX_FOCUS}
              value={focus}
              disabled={busy}
              placeholder="O que você deseja trabalhar?"
              aria-describedby="plans-new-focus-count"
              onChange={(e) => {
                const v = e.target.value;
                change(() => setFocus(v));
              }}
            />
            <p id="plans-new-focus-count" className="ds-field__hint plans-new-counter">
              {focus.length}/{MAX_FOCUS}
            </p>
          </div>

          <div className="ds-field">
            <span className="ds-label" id="plans-new-diff-label">Dificuldades consideradas</span>
            {topics.length === 0 ? (
              <p className="plans-new-warn">
                Este paciente não tem dificuldades mapeadas. Cadastre-as na ficha do paciente para gerar o plano.{" "}
                <Link className="ds-link" to={`/alunos/${encodeURIComponent(student.id)}`}>
                  Abrir ficha do paciente
                </Link>
              </p>
            ) : (
              <>
                <div className="plans-new-chips" role="group" aria-labelledby="plans-new-diff-label">
                  {topics.map((t) => {
                    const on = selected.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        className={`ds-chip${on ? " is-active" : ""}`}
                        aria-pressed={on}
                        disabled={busy}
                        onClick={() =>
                          change(() =>
                            setDiffs(on ? selected.filter((x) => x !== t) : topics.filter((x) => x === t || selected.includes(x)))
                          )
                        }
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
                {selected.length === 0 && (
                  <p className="ds-field__error" role="alert">Selecione pelo menos uma dificuldade.</p>
                )}
              </>
            )}
          </div>

          {isPdi ? (
            <div className="ds-field">
              <span className="ds-label" id="plans-new-duration-label">Duração de referência</span>
              <div className="ds-segmented plans-new-segmented" role="radiogroup" aria-labelledby="plans-new-duration-label">
                {[3, 6].map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={durationMonths === m}
                    className={`ds-segmented__item${durationMonths === m ? " is-active" : ""}`}
                    disabled={busy}
                    onClick={() => durationMonths !== m && change(() => setDurationMonths(m))}
                  >
                    {m} meses
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="ds-field">
                <label className="ds-label" htmlFor="plans-new-date">Data da sessão</label>
                <input
                  id="plans-new-date"
                  type="date"
                  className="ds-input"
                  value={sessionDate}
                  required
                  disabled={busy}
                  onChange={(e) => {
                    const v = e.target.value;
                    change(() => setSessionDate(v));
                  }}
                />
              </div>
              {parent.status === "loading" && (
                <p className="ds-text-muted plans-new-small" role="status">Consultando o PDI ativo…</p>
              )}
              {parent.status === "ready" && parent.plan && (
                <p className="plans-new-small">Baseado no PDI: {parent.plan.title}</p>
              )}
              {parent.status === "error" && (
                <p className="ds-field__error" role="alert">Não foi possível consultar o PDI ativo.</p>
              )}
            </>
          )}

          {templates.length > 0 && (
            <div className="ds-field">
              <label className="ds-label" htmlFor="plans-new-anamnese">Incluir anamnese</label>
              <select
                id="plans-new-anamnese"
                className="ds-select"
                value={templateId}
                disabled={busy}
                onChange={(e) => {
                  const v = e.target.value;
                  change(() => setTemplateId(v));
                }}
              >
                <option value="">Não incluir</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
            </div>
          )}

          <p className="plans-new-note">
            <SparkleIcon />
            <span>
              Contexto conectado: dificuldades do paciente, PDI ativo e anamnese selecionada ajudam a gerar as metas.
              O rascunho não é salvo automaticamente.
            </span>
          </p>

          {busy ? (
            <div className="plans-new-busy" aria-live="polite">
              <span className="ds-state__spinner" aria-hidden="true" />
              <div className="plans-new-busy__text">
                <p className="plans-new-busy__title">Gerando o planejamento…</p>
                <p className="ds-text-muted plans-new-small">
                  Isso pode levar até um minuto. Você pode continuar nesta página.
                </p>
              </div>
              <button type="button" className="ds-btn ds-btn--secondary" onClick={onCancel}>
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block"
              disabled={!canGenerate}
              onClick={onGenerate}
            >
              Gerar planejamento com IA
            </button>
          )}

          {gen.status === "error" && (
            <div className="plans-new-alert" role="alert">
              <p>{gen.error}</p>
              {lastInput && (
                <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => runGenerate(lastInput)}>
                  Tentar de novo
                </button>
              )}
            </div>
          )}
        </div>

        {draft && form && (
          <section className="ds-card plans-new-card plans-new-draft" aria-labelledby="plans-new-draft-title">
            <div className="plans-new-draft__head">
              <h2
                id="plans-new-draft-title"
                className="ds-section-title plans-new-draft__title"
                tabIndex={-1}
                ref={draftHeadingRef}
              >
                Rascunho
              </h2>
              <StatusBadge tone="warning">Rascunho não salvo</StatusBadge>
              <StatusBadge tone="brand">Editável</StatusBadge>
            </div>

            <dl className="plans-new-facts">
              {draft.type === "PDI" ? (
                <>
                  <div>
                    <dt>Início sugerido</dt>
                    <dd>{formatDate(draft.suggestedStartDate)}</dd>
                  </div>
                  <div>
                    <dt>Fim sugerido</dt>
                    <dd>{formatDate(draft.suggestedEndDate)}</dd>
                  </div>
                  {draft.suggestedNextReviewDate && (
                    <div>
                      <dt>Próxima revisão sugerida</dt>
                      <dd>{formatDate(draft.suggestedNextReviewDate)}</dd>
                    </div>
                  )}
                </>
              ) : (
                <div>
                  <dt>Data da sessão</dt>
                  <dd>{formatDate((lastInput && lastInput.sessionDate) || draft.suggestedStartDate)}</dd>
                </div>
              )}
            </dl>

            <PlanForm
              idPrefix="plans-new"
              value={form}
              onChange={(v) => {
                setForm(v);
                setEdited(true);
              }}
              errors={submitted ? errors : {}}
              disabled={saving}
            />

            {draft.rationale && (
              <div className="plans-new-rationale">
                <h3 className="plans-new-rationale__title">Por que essas metas</h3>
                <p>{draft.rationale}</p>
              </div>
            )}
          </section>
        )}

        {draft && form && saveError && (
          <div className="plans-new-alert" role="alert" ref={saveAlertRef}>
            <p>{saveError.message}</p>
            {saveError.activePlanId && (
              <Link className="ds-link" to={planRoutes.detail(saveError.activePlanId)}>
                Ver PDI ativo
              </Link>
            )}
          </div>
        )}

        {draft && form && (
          <div className="ds-action-bar">
            <button type="button" className="ds-btn ds-btn--secondary" onClick={onShare} disabled={saving}>
              Compartilhar
            </button>
            <button type="button" className="ds-btn ds-btn--primary" onClick={onSave} disabled={saving}>
              {saving ? "Salvando..." : `Salvar ${draft.type}`}
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="ds-page plans-new-page">
      <Navbar activePage="resources" />
      <main className="ds-container ds-container--narrow plans-new-main">
        {header}
        {body}
      </main>
    </div>
  );
}
