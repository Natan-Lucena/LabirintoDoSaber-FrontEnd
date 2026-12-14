// Shared form sections of the evolution register/edit screens (gap-e4 §B1/B2).
import React from "react";
import NextSessionSuggestionBlock from "./NextSessionSuggestionBlock";
import {
  CRITERION_RESULTS,
  CRITERION_RESULT_LABELS,
  GOAL_STATUSES,
  MAX_CRITERIA,
  MAX_RECORD,
  MAX_TEXT,
  attemptsLabel,
  emptyCriterion,
} from "./schema";
import { GOAL_STATUS_LABELS } from "./format";
import "./evolution-form.css";

/** Focus (and scroll to) the first field flagged invalid, in DOM order. */
export function focusFirstInvalid(root) {
  const scope = root || document;
  const el = scope.querySelector('[aria-invalid="true"]');
  if (el) {
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.focus({ preventScroll: true });
    return true;
  }
  return false;
}

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p className="ds-field__error" id={id}>
      {message}
    </p>
  );
}

function fieldProps(id, error) {
  return {
    id,
    "aria-invalid": error ? "true" : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
}

function CriterionFieldset({ criterion, index, errors, onPatch, onRemove }) {
  const n = index + 1;
  const p = `criteria.${index}`;
  const linked = Boolean(criterion.goalId);
  const counts = attemptsLabel(criterion.attempts, criterion.successes);
  const descId = `${p}.description`;
  const attId = `${p}.attempts`;
  const sucId = `${p}.successes`;
  const noteId = `${p}.note`;
  return (
    <fieldset className="evf-criterion">
      <legend className={linked ? "evf-criterion__legend" : "ds-sr-only"}>
        {linked ? criterion.description : `Critério ${n}`}
      </legend>
      {linked ? (
        criterion.successCriterion && (
          <p className="evf-criterion__success">
            Critério de sucesso: {criterion.successCriterion}
          </p>
        )
      ) : (
        <div className="ds-field">
          <label className="ds-label" htmlFor={descId}>
            Critério {n}
          </label>
          <input
            {...fieldProps(descId, errors[descId])}
            className="ds-input"
            type="text"
            maxLength={MAX_TEXT + 100}
            placeholder="Descreva o critério observado"
            value={criterion.description}
            onChange={(e) => onPatch({ description: e.target.value })}
          />
          <FieldError id={`${descId}-error`} message={errors[descId]} />
        </div>
      )}

      <div className="ds-field">
        <label className="ds-label" htmlFor={`${p}.result`}>
          Resultado
        </label>
        <select
          id={`${p}.result`}
          className="ds-select"
          value={criterion.result}
          onChange={(e) => onPatch({ result: e.target.value })}
        >
          {CRITERION_RESULTS.map((r) => (
            <option key={r} value={r}>
              {CRITERION_RESULT_LABELS[r]}
            </option>
          ))}
        </select>
      </div>

      <div className="evf-counts">
        <div className="ds-field">
          <label className="ds-label" htmlFor={attId}>
            Tentativas
          </label>
          <input
            {...fieldProps(attId, errors[attId])}
            className="ds-input"
            type="text"
            inputMode="numeric"
            placeholder="Opcional"
            value={criterion.attempts}
            onChange={(e) => onPatch({ attempts: e.target.value })}
          />
          <FieldError id={`${attId}-error`} message={errors[attId]} />
        </div>
        <div className="ds-field">
          <label className="ds-label" htmlFor={sucId}>
            Acertos
          </label>
          <input
            {...fieldProps(sucId, errors[sucId])}
            className="ds-input"
            type="text"
            inputMode="numeric"
            placeholder="Opcional"
            value={criterion.successes}
            onChange={(e) => onPatch({ successes: e.target.value })}
          />
          <FieldError id={`${sucId}-error`} message={errors[sucId]} />
        </div>
      </div>
      {counts && <p className="evf-counts-line">{counts}</p>}

      <div className="ds-field">
        <label className="ds-label" htmlFor={noteId}>
          Nota
        </label>
        <textarea
          {...fieldProps(noteId, errors[noteId])}
          className="ds-textarea"
          rows={2}
          maxLength={MAX_TEXT}
          value={criterion.note}
          onChange={(e) => onPatch({ note: e.target.value })}
        />
        <FieldError id={`${noteId}-error`} message={errors[noteId]} />
      </div>

      <div className="evf-criterion__footer">
        <button
          type="button"
          className="ds-btn ds-btn--danger-soft ds-btn--sm"
          aria-label={`Remover critério ${n}`}
          onClick={onRemove}
        >
          Remover critério {n}
        </button>
      </div>
    </fieldset>
  );
}

/**
 * Props: values, onChange(values), errors (flat map), sessionId, planType ("PE"|"PDI"|undefined),
 * showCriteria (bool).
 */
export default function EvolutionForm({
  values,
  onChange,
  errors = {},
  sessionId,
  planType,
  showCriteria,
}) {
  const criteria = values.criteria || [];

  function patchCriterion(index, patch) {
    onChange({
      ...values,
      criteria: criteria.map((c, i) => (i === index ? { ...c, ...patch } : c)),
    });
  }
  function removeCriterion(index) {
    onChange({ ...values, criteria: criteria.filter((_, i) => i !== index) });
  }
  function addCriterion() {
    if (criteria.length >= MAX_CRITERIA) return;
    onChange({ ...values, criteria: [...criteria, emptyCriterion()] });
  }

  const goalRows = criteria
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.goalId && c.goalStatus);
  const record = values.descriptiveRecord || "";

  return (
    <>
      {showCriteria && (
        <section className="ds-card evf-card" aria-labelledby="evf-criteria-title">
          <h2 className="ds-section-title evf-card__title" id="evf-criteria-title">
            Critérios da sessão
          </h2>
          {criteria.length === 0 && (
            <p className="evf-empty">
              Nenhum critério nesta evolução. Inclua um critério livre, se quiser.
            </p>
          )}
          <div className="evf-criteria">
            {criteria.map((c, i) => (
              <CriterionFieldset
                key={c.key}
                criterion={c}
                index={i}
                errors={errors}
                onPatch={(patch) => patchCriterion(i, patch)}
                onRemove={() => removeCriterion(i)}
              />
            ))}
          </div>
          <div className="evf-add">
            <button
              type="button"
              className="ds-btn ds-btn--secondary"
              onClick={addCriterion}
              disabled={criteria.length >= MAX_CRITERIA}
            >
              Incluir critério livre
            </button>
            {errors.criteria && (
              <p className="ds-field__error" role="alert">
                {errors.criteria}
              </p>
            )}
          </div>
        </section>
      )}

      {goalRows.length > 0 && (
        <section className="ds-card evf-card" aria-labelledby="evf-goals-title">
          <h2 className="ds-section-title evf-card__title" id="evf-goals-title">
            Atualizar prontuário
          </h2>
          <p className="ds-field__hint evf-note">
            Ao salvar, o estado das metas do {planType || "PDI"} muda junto com a evolução.
          </p>
          <div className="evf-goals">
            {goalRows.map(({ c, i }) => (
              <div className="ds-field" key={c.key}>
                <label className="ds-label" htmlFor={`criteria.${i}.goalStatus`}>
                  {c.description}
                </label>
                <select
                  id={`criteria.${i}.goalStatus`}
                  className="ds-select"
                  value={c.goalStatus}
                  onChange={(e) => patchCriterion(i, { goalStatus: e.target.value })}
                >
                  {GOAL_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {GOAL_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="ds-card evf-card" aria-labelledby="evf-record-title">
        <h2 className="ds-section-title evf-card__title" id="evf-record-title">
          Registro descritivo
        </h2>
        <div className="ds-field">
          <label className="ds-label" htmlFor="descriptiveRecord">
            Registro descritivo
          </label>
          <textarea
            {...fieldProps("descriptiveRecord", errors.descriptiveRecord)}
            className="ds-textarea evf-textarea"
            rows={6}
            maxLength={MAX_RECORD}
            placeholder="Como foi a sessão? Observações importantes para o prontuário."
            value={record}
            onChange={(e) => onChange({ ...values, descriptiveRecord: e.target.value })}
          />
          <div className="evf-record-foot">
            <FieldError id="descriptiveRecord-error" message={errors.descriptiveRecord} />
            <span className="evf-counter">
              {record.length}/{MAX_RECORD}
            </span>
          </div>
        </div>
      </section>

      <NextSessionSuggestionBlock
        sessionId={sessionId}
        values={values}
        onChange={(text) => onChange({ ...values, nextSessionSuggestion: text })}
        error={errors.nextSessionSuggestion}
      />
    </>
  );
}
