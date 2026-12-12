// Editable plan form (draft on /planos/novo and "Editar plano" on /planos/:id).
// Controlled: the parent owns `value` and gets every change through onChange(next).
// gap-e1-3 §2.9 Draft/Detail: "Título", "Objetivo geral", "Metas prioritárias"
// (description + success criterion; add, remove, move up/down; 1–10),
// "Ajustes do profissional" (professionalNotes). ACHIEVED goals cannot be removed.
import React from "react";
import StatusBadge from "../../components/ui/StatusBadge";
import { GOAL_STATUS_TONES, MAX_GOALS, goalStatusLabel } from "./planUtils";
import "./plans.css";

let keySeq = 0;
function nextKey() {
  keySeq += 1;
  return `g${Date.now().toString(36)}${keySeq}`;
}

/** A new empty goal row. */
export function newGoal() {
  return { key: nextKey(), description: "", successCriterion: "" };
}

/** PlanDraft (POST /plan/generate) -> form value. */
export function draftToFormValue(draft) {
  return {
    title: (draft && draft.title) || "",
    generalObjective: (draft && draft.generalObjective) || "",
    professionalNotes: "",
    goals: ((draft && draft.goals) || []).map((g) => ({
      key: nextKey(),
      description: g.description || "",
      successCriterion: g.successCriterion || "",
    })),
  };
}

/** Plan (GET /plan/:id) -> form value. Keeps goal ids and statuses. */
export function planToFormValue(plan) {
  return {
    title: (plan && plan.title) || "",
    generalObjective: (plan && plan.generalObjective) || "",
    professionalNotes: (plan && plan.professionalNotes) || "",
    goals: [...((plan && plan.goals) || [])]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((g) => ({
        key: g.id || nextKey(),
        id: g.id,
        status: g.status,
        description: g.description || "",
        successCriterion: g.successCriterion || "",
      })),
  };
}

/**
 * Goals for the API. withIds=true (PUT /plan/:id) keeps `id` on existing goals so the
 * server updates them keeping their status; new rows go without id. Empty optional
 * successCriterion is omitted (optional fields are absent, never null).
 */
export function toGoalsPayload(goals, { withIds = false } = {}) {
  return (goals || []).map((g) => {
    const out = {};
    if (withIds && g.id) out.id = g.id;
    out.description = String(g.description || "").trim();
    const crit = String(g.successCriterion || "").trim();
    if (crit) out.successCriterion = crit;
    return out;
  });
}

/** Client validation; returns {} when valid. Keys: title, generalObjective, goals, goal:<key>. */
export function validatePlanForm(value) {
  const errors = {};
  if (!String(value.title || "").trim()) errors.title = "Informe o título";
  if (!String(value.generalObjective || "").trim()) errors.generalObjective = "Informe o objetivo";
  const goals = value.goals || [];
  if (goals.length === 0) errors.goals = "Inclua pelo menos uma meta";
  if (goals.length > MAX_GOALS) errors.goals = "O plano aceita no máximo 10 metas.";
  goals.forEach((g) => {
    if (!String(g.description || "").trim()) errors[`goal:${g.key}`] = "Informe a meta";
  });
  return errors;
}

const ArrowUp = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="18 15 12 9 6 15" />
  </svg>
);
const ArrowDown = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);
const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
);

/**
 * Props:
 *  - value, onChange(next)
 *  - errors: from validatePlanForm (shown only after a submit attempt — the parent decides)
 *  - idPrefix: unique per page ("pln-new", "pln-edit")
 *  - protectedGoalIds: ids that cannot be removed (ACHIEVED)
 *  - disabled
 *  - children: extra fields rendered after "Ajustes do profissional" (dates)
 */
export default function PlanForm({
  value,
  onChange,
  errors = {},
  idPrefix = "pln-form",
  protectedGoalIds = [],
  disabled = false,
  children,
}) {
  const goals = value.goals || [];
  const protectedSet = new Set(protectedGoalIds);
  const set = (patch) => onChange({ ...value, ...patch });
  const setGoal = (key, patch) =>
    set({ goals: goals.map((g) => (g.key === key ? { ...g, ...patch } : g)) });
  const move = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= goals.length) return;
    const next = goals.slice();
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    set({ goals: next });
  };
  const remove = (key) => set({ goals: goals.filter((g) => g.key !== key) });
  const add = () => {
    if (goals.length >= MAX_GOALS) return;
    set({ goals: [...goals, newGoal()] });
  };

  const fid = (name) => `${idPrefix}-${name}`;

  return (
    <div className="plans-form">
      <div className="ds-field">
        <label className="ds-label" htmlFor={fid("title")}>Título</label>
        <input
          id={fid("title")}
          className="ds-input"
          value={value.title}
          maxLength={200}
          disabled={disabled}
          aria-invalid={errors.title ? "true" : undefined}
          aria-describedby={errors.title ? fid("title-err") : undefined}
          onChange={(e) => set({ title: e.target.value })}
        />
        {errors.title && <p id={fid("title-err")} className="ds-field__error">{errors.title}</p>}
      </div>

      <div className="ds-field">
        <label className="ds-label" htmlFor={fid("objective")}>Objetivo geral</label>
        <textarea
          id={fid("objective")}
          className="ds-textarea"
          value={value.generalObjective}
          rows={3}
          disabled={disabled}
          aria-invalid={errors.generalObjective ? "true" : undefined}
          aria-describedby={errors.generalObjective ? fid("objective-err") : undefined}
          onChange={(e) => set({ generalObjective: e.target.value })}
        />
        {errors.generalObjective && (
          <p id={fid("objective-err")} className="ds-field__error">{errors.generalObjective}</p>
        )}
      </div>

      <fieldset className="plans-form__goals" aria-describedby={errors.goals ? fid("goals-err") : undefined}>
        <legend className="plans-form__legend">
          Metas prioritárias <span className="plans-form__count">{goals.length}/{MAX_GOALS}</span>
        </legend>

        {goals.length === 0 && (
          <p className="plans-form__empty">Nenhuma meta ainda. Adicione a primeira.</p>
        )}

        <ol className="plans-form__goal-list">
          {goals.map((g, index) => {
            const locked = g.id && protectedSet.has(g.id);
            const errKey = `goal:${g.key}`;
            const n = index + 1;
            return (
              <li key={g.key} className="plans-form__goal">
                <div className="plans-form__goal-head">
                  <span className="plans-form__goal-num" aria-hidden="true">{n}</span>
                  <span className="plans-form__goal-title">Meta {n}</span>
                  {g.status && (
                    <StatusBadge tone={GOAL_STATUS_TONES[g.status] || "neutral"}>
                      {goalStatusLabel(g.status)}
                    </StatusBadge>
                  )}
                  <span className="plans-form__goal-tools">
                    <button
                      type="button"
                      className="ds-btn ds-btn--ghost ds-btn--icon plans-form__tool"
                      aria-label={`Mover meta ${n} para cima`}
                      disabled={disabled || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      type="button"
                      className="ds-btn ds-btn--ghost ds-btn--icon plans-form__tool"
                      aria-label={`Mover meta ${n} para baixo`}
                      disabled={disabled || index === goals.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown />
                    </button>
                    <button
                      type="button"
                      className="ds-btn ds-btn--ghost ds-btn--icon plans-form__tool plans-form__tool--danger"
                      aria-label={locked ? `Meta ${n} atingida não pode ser removida` : `Remover meta ${n}`}
                      title={locked ? "Uma meta atingida não pode ser removida." : undefined}
                      disabled={disabled || locked}
                      onClick={() => remove(g.key)}
                    >
                      <TrashIcon />
                    </button>
                  </span>
                </div>

                <div className="ds-field">
                  <label className="ds-label" htmlFor={fid(`goal-${g.key}`)}>Descrição da meta</label>
                  <textarea
                    id={fid(`goal-${g.key}`)}
                    className="ds-textarea plans-form__goal-text"
                    rows={2}
                    value={g.description}
                    disabled={disabled}
                    aria-invalid={errors[errKey] ? "true" : undefined}
                    aria-describedby={errors[errKey] ? fid(`goal-${g.key}-err`) : undefined}
                    onChange={(e) => setGoal(g.key, { description: e.target.value })}
                  />
                  {errors[errKey] && (
                    <p id={fid(`goal-${g.key}-err`)} className="ds-field__error">{errors[errKey]}</p>
                  )}
                </div>
                <div className="ds-field">
                  <label className="ds-label" htmlFor={fid(`crit-${g.key}`)}>Critério de sucesso</label>
                  <input
                    id={fid(`crit-${g.key}`)}
                    className="ds-input"
                    value={g.successCriterion}
                    placeholder="Como saber que a meta foi atingida (opcional)"
                    disabled={disabled}
                    onChange={(e) => setGoal(g.key, { successCriterion: e.target.value })}
                  />
                </div>
              </li>
            );
          })}
        </ol>

        {errors.goals && <p id={fid("goals-err")} className="ds-field__error">{errors.goals}</p>}

        <button
          type="button"
          className="ds-btn ds-btn--secondary plans-form__add"
          onClick={add}
          disabled={disabled || goals.length >= MAX_GOALS}
        >
          + Adicionar meta
        </button>
      </fieldset>

      <div className="ds-field">
        <label className="ds-label" htmlFor={fid("notes")}>Ajustes do profissional</label>
        <textarea
          id={fid("notes")}
          className="ds-textarea"
          rows={3}
          value={value.professionalNotes}
          placeholder="Observações suas sobre o plano (opcional)"
          disabled={disabled}
          onChange={(e) => set({ professionalNotes: e.target.value })}
        />
      </div>

      {children}
    </div>
  );
}

export { PlanForm };
