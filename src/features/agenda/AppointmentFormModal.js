import React, { useEffect, useRef, useState } from "react";

import Modal from "../../components/ui/Modal";
import { useToast } from "../../components/ui/Toast";
import {
  createAppointment,
  createAppointmentSeries,
  updateAppointment,
  updateAppointmentSeries,
} from "../../api/appointments";
import { getApiError } from "../../api/client";
import { combineDateTimeISO, formatTime, toDateOnly } from "../../lib/dates";
import { ALL_CONFLICT_MESSAGE, appointmentErrorMessage, CONFLICT_MESSAGE, conflictingAppointmentId } from "./errors";
import {
  DATE_LOCKED_HINT,
  DEFAULT_OCCURRENCES,
  maxOccurrences,
  occurrencesError,
  previewText,
  REPEAT_OPTIONS,
} from "./series";
import SkippedNotice from "./SkippedNotice";
import "./agenda-form.css";

const COPY = {
  create: { title: "Novo atendimento", submit: "Agendar atendimento", toast: "Atendimento agendado" },
  edit: { title: "Editar atendimento", submit: "Salvar alterações", toast: "Atendimento atualizado" },
  reschedule: {
    title: "Remarcar atendimento",
    submit: "Remarcar atendimento",
    toast: "Atendimento remarcado",
  },
  reactivate: {
    title: "Reativar atendimento",
    submit: "Reativar atendimento",
    toast: "Atendimento reativado",
  },
  observation: { title: "Editar observação", submit: "Salvar observação", toast: "Observação salva" },
};

const TYPE_SUGGESTIONS = ["Psicopedagogia", "Avaliação"];
const FIELD_ERROR_KEYS = ["type", "durationMinutes", "scheduledAt", "observation", "studentId", "occurrences"];

function resolveMode(appointment, requested) {
  if (!appointment) return "create";
  if (appointment.status === "PENDING") return requested === "reschedule" ? "reschedule" : "edit";
  if (appointment.status === "CANCELLED" && requested === "reactivate") return "reactivate";
  return "observation";
}

function validate(values, { mode, repeat }) {
  const errors = {};
  if (mode === "create" && !values.studentId) errors.studentId = "Selecione o aluno";
  if (mode !== "observation") {
    if (!values.date) errors.date = "Selecione a data";
    if (!values.time) errors.time = "Selecione o horário";
  }
  if (values.type.trim().length > 50) errors.type = "O tipo deve ter até 50 caracteres";
  const duration = values.duration.trim();
  if (duration) {
    const n = Number(duration);
    if (!Number.isInteger(n) || n < 15 || n > 240) {
      errors.duration = "A duração deve ser entre 15 e 240 minutos";
    }
  }
  if (mode === "create" && repeat !== "NONE") {
    const err = occurrencesError(repeat, values.occurrences);
    if (err) errors.occurrences = err;
  }
  return errors;
}

function initialValues(appointment, mode, students, prefill) {
  if (appointment) {
    return {
      studentId: appointment.studentId || "",
      date: toDateOnly(appointment.scheduledAt) || "",
      time: formatTime(appointment.scheduledAt) || "",
      type: appointment.type || "",
      duration: String(appointment.durationMinutes || ""),
      observation: appointment.observation || "",
      occurrences: DEFAULT_OCCURRENCES,
    };
  }
  const wanted = prefill && prefill.studentId;
  const studentId = wanted && (students || []).some((s) => s.id === wanted) ? wanted : "";
  return {
    studentId,
    date: (prefill && prefill.date) || "",
    time: "",
    type: "",
    duration: "",
    observation: "",
    occurrences: DEFAULT_OCCURRENCES,
  };
}

function FormModal({
  mode,
  appointment,
  following,
  students,
  prefill,
  ownAppointmentIds,
  onClose,
  onSaved,
  onOpenAppointment,
}) {
  const toast = useToast();
  const copy = COPY[mode];
  const [values, setValues] = useState(() => initialValues(appointment, mode, students, prefill));
  const [repeat, setRepeat] = useState("NONE");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiFieldErrors, setApiFieldErrors] = useState({});
  const [conflict, setConflict] = useState(null);
  const [generalError, setGeneralError] = useState("");
  const [skippedState, setSkippedState] = useState(null);
  const [errorTick, setErrorTick] = useState(0);
  const formRef = useRef(null);

  // After a failed submit, bring the first error into view (the sheet body scrolls on phones).
  useEffect(() => {
    if (!errorTick || !formRef.current) return;
    const first = formRef.current.querySelector(".ds-field__error");
    if (first && typeof first.scrollIntoView === "function") {
      first.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [errorTick]);

  const isCreate = mode === "create";
  const isSeries = isCreate && repeat !== "NONE";
  const observationOnly = mode === "observation";
  const detailsLocked = mode === "reschedule" || mode === "reactivate" || observationOnly;
  const dateLocked = observationOnly || following;
  const errors = submitted ? validate(values, { mode, repeat }) : {};

  const setField = (name) => (event) => {
    const value = event.target.value;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (name === "date" || name === "time" || name === "occurrences") {
      setConflict(null);
      setGeneralError("");
    }
    const cleared = name === "date" || name === "time" ? ["scheduledAt"] : [name];
    setApiFieldErrors((prev) => {
      if (!cleared.some((key) => prev[key])) return prev;
      const next = { ...prev };
      cleared.forEach((key) => delete next[key]);
      return next;
    });
  };

  const setDigits = (name) => (event) => {
    const value = event.target.value.replace(/\D/g, "");
    setValues((prev) => ({ ...prev, [name]: value }));
    if (name === "occurrences") {
      setConflict(null);
      setGeneralError("");
    }
  };

  const changeRepeat = (key) => {
    setRepeat(key);
    setConflict(null);
    setGeneralError("");
  };

  const handleFailure = (err) => {
    const apiError = getApiError(err);
    if (apiError.code === "APPOINTMENT_CONFLICT") {
      if (isSeries) {
        setGeneralError(ALL_CONFLICT_MESSAGE);
      } else {
        setConflict({ id: conflictingAppointmentId(err) });
      }
      return;
    }
    const fieldErrors = apiError.fieldErrors || {};
    const mapped = {};
    FIELD_ERROR_KEYS.forEach((key) => {
      if (fieldErrors[key]) mapped[key] = String(fieldErrors[key]);
    });
    if (Object.keys(mapped).length > 0) {
      setApiFieldErrors(mapped);
      return;
    }
    setGeneralError(appointmentErrorMessage(err));
  };

  const finishSeries = (result, doneLabel) => {
    const skipped = (result && result.skipped) || [];
    if (skipped.length > 0) {
      setSkippedState({ result, doneLabel });
      return;
    }
    const count = ((result && result.created) || []).length;
    toast.success(isCreate ? `${count} atendimentos agendados` : copy.toast);
    onSaved({ kind: "series", result });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    if (Object.keys(validate(values, { mode, repeat })).length > 0) {
      setErrorTick((n) => n + 1);
      return;
    }

    setConflict(null);
    setGeneralError("");
    setApiFieldErrors({});

    const type = values.type.trim();
    const duration = values.duration.trim();
    const observation = values.observation.trim();
    const scheduledAt = observationOnly ? undefined : combineDateTimeISO(values.date, values.time);

    try {
      if (isCreate) {
        const optional = {
          ...(type && { type }),
          ...(duration && { durationMinutes: Number(duration) }),
          ...(observation && { observation }),
        };
        setSaving(true);
        if (repeat === "NONE") {
          const created = await createAppointment({
            studentId: values.studentId,
            scheduledAt,
            ...optional,
          });
          toast.success(copy.toast);
          onSaved({ kind: "single", appointment: created });
        } else {
          const result = await createAppointmentSeries({
            studentId: values.studentId,
            scheduledAt,
            frequency: repeat,
            occurrences: Number(values.occurrences),
            ...optional,
          });
          finishSeries(result, "agendados");
        }
        return;
      }

      const input = {};
      if (mode === "reactivate") input.status = "PENDING";
      if (
        !observationOnly &&
        scheduledAt &&
        new Date(scheduledAt).getTime() !== new Date(appointment.scheduledAt).getTime()
      ) {
        input.scheduledAt = scheduledAt;
      }
      if (!detailsLocked && type && type !== (appointment.type || "")) input.type = type;
      if (!detailsLocked && duration && Number(duration) !== appointment.durationMinutes) {
        input.durationMinutes = Number(duration);
      }
      if (mode !== "reschedule" && observation !== (appointment.observation || "")) {
        input.observation = observation || null;
      }
      if (Object.keys(input).length === 0) {
        onClose();
        return;
      }

      setSaving(true);
      const useSeries =
        following &&
        appointment.seriesId &&
        appointment.status === "PENDING" &&
        (mode === "edit" || mode === "reschedule");
      if (useSeries) {
        const { status, ...rest } = input;
        const result = await updateAppointmentSeries(appointment.seriesId, {
          fromAppointmentId: appointment.id,
          ...rest,
        });
        finishSeries(result, "alterados");
      } else {
        const data = await updateAppointment(appointment.id, input);
        toast.success(copy.toast);
        onSaved({ kind: "single", appointment: data });
      }
    } catch (err) {
      handleFailure(err);
      setErrorTick((n) => n + 1);
    } finally {
      setSaving(false);
    }
  };

  /* ---------------------------------------------------------------- */
  if (skippedState) {
    return (
      <Modal open onClose={() => onSaved({ kind: "series", result: skippedState.result })} title={copy.title} size="md" dismissible={false}>
        <SkippedNotice
          doneCount={((skippedState.result && skippedState.result.created) || []).length}
          doneLabel={skippedState.doneLabel}
          skipped={skippedState.result.skipped}
          ownAppointmentIds={ownAppointmentIds}
          onOpen={onOpenAppointment}
          onDone={() => onSaved({ kind: "series", result: skippedState.result })}
        />
      </Modal>
    );
  }

  const occurrencesMsg = errors.occurrences || apiFieldErrors.occurrences;
  const preview =
    isSeries && !occurrencesError(repeat, values.occurrences) && values.date && values.time
      ? previewText(values.date, values.time, repeat, values.occurrences)
      : "";
  const submitLabel = saving
    ? "Salvando..."
    : isSeries
    ? occurrencesError(repeat, values.occurrences)
      ? "Agendar atendimentos"
      : `Agendar ${Number(values.occurrences)} atendimentos`
    : copy.submit;

  const studentMsg = errors.studentId || apiFieldErrors.studentId;
  const dateMsg = errors.date;
  const timeMsg = errors.time || apiFieldErrors.scheduledAt || (conflict ? CONFLICT_MESSAGE : "");
  const typeMsg = errors.type || apiFieldErrors.type;
  const durationMsg = errors.duration || apiFieldErrors.durationMinutes;
  const observationMsg = apiFieldErrors.observation;

  const describe = (...ids) => ids.filter(Boolean).join(" ") || undefined;

  const footer = (
    <>
      <button type="button" className="ds-btn ds-btn--secondary" onClick={onClose}>
        Cancelar
      </button>
      <button type="submit" form="agf-form" className="ds-btn ds-btn--primary" disabled={saving}>
        {submitLabel}
      </button>
    </>
  );

  return (
    <Modal open onClose={onClose} title={copy.title} size="md" footer={footer}>
      <form id="agf-form" ref={formRef} className="agf-form" onSubmit={handleSubmit} noValidate>
        {isCreate && (
          <div className="ds-field">
            <label className="ds-label" htmlFor="agf-student">
              Aluno
            </label>
            <select
              id="agf-student"
              className="ds-select"
              value={values.studentId}
              onChange={setField("studentId")}
              aria-invalid={studentMsg ? "true" : undefined}
              aria-describedby={describe(studentMsg && "agf-student-error")}
            >
              <option value="">Selecionar aluno</option>
              {(students || []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {studentMsg && (
              <p id="agf-student-error" className="ds-field__error">
                {studentMsg}
              </p>
            )}
          </div>
        )}

        <div className="agf-row">
          <div className="ds-field">
            <label className="ds-label" htmlFor="agf-date">
              Data
            </label>
            <input
              id="agf-date"
              type="date"
              className="ds-input"
              value={values.date}
              onChange={setField("date")}
              disabled={dateLocked}
              aria-invalid={dateMsg ? "true" : undefined}
              aria-describedby={describe(dateMsg && "agf-date-error", following && "agf-date-hint")}
            />
            {following && (
              <p id="agf-date-hint" className="ds-field__hint">
                {DATE_LOCKED_HINT}
              </p>
            )}
            {dateMsg && (
              <p id="agf-date-error" className="ds-field__error">
                {dateMsg}
              </p>
            )}
          </div>

          <div className="ds-field">
            <label className="ds-label" htmlFor="agf-time">
              Horário
            </label>
            <input
              id="agf-time"
              type="time"
              className="ds-input"
              value={values.time}
              onChange={setField("time")}
              disabled={observationOnly}
              aria-invalid={timeMsg ? "true" : undefined}
              aria-describedby={describe(timeMsg && "agf-time-error")}
            />
            {timeMsg && (
              <div className="agf-conflict">
                <p id="agf-time-error" className="ds-field__error">
                  {timeMsg}
                </p>
                {conflict && conflict.id && ownAppointmentIds && ownAppointmentIds.has(conflict.id) && (
                  <button
                    type="button"
                    className="ds-btn ds-btn--ghost"
                    onClick={() => onOpenAppointment(conflict.id)}
                  >
                    Ver atendimento
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="ds-field">
          <label className="ds-label" htmlFor="agf-type">
            Tipo de atendimento
          </label>
          <input
            id="agf-type"
            type="text"
            className="ds-input"
            maxLength={50}
            value={values.type}
            onChange={setField("type")}
            disabled={detailsLocked}
            aria-invalid={typeMsg ? "true" : undefined}
            aria-describedby={describe(typeMsg && "agf-type-error")}
          />
          <div className="agf-chips">
            {TYPE_SUGGESTIONS.map((label) => {
              const active = values.type === label;
              return (
                <button
                  key={label}
                  type="button"
                  className={`ds-chip${active ? " is-active" : ""}`}
                  aria-pressed={active}
                  disabled={detailsLocked}
                  onClick={() => setValues((prev) => ({ ...prev, type: label }))}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {typeMsg && (
            <p id="agf-type-error" className="ds-field__error">
              {typeMsg}
            </p>
          )}
        </div>

        <div className="ds-field">
          <label className="ds-label" htmlFor="agf-duration">
            Duração (minutos)
          </label>
          <input
            id="agf-duration"
            type="text"
            inputMode="numeric"
            className="ds-input"
            value={values.duration}
            onChange={setDigits("duration")}
            disabled={detailsLocked}
            aria-invalid={durationMsg ? "true" : undefined}
            aria-describedby={describe("agf-duration-hint", durationMsg && "agf-duration-error")}
          />
          <p id="agf-duration-hint" className="ds-field__hint">
            Padrão: 50 minutos
          </p>
          {durationMsg && (
            <p id="agf-duration-error" className="ds-field__error">
              {durationMsg}
            </p>
          )}
        </div>

        <div className="ds-field">
          <label className="ds-label" htmlFor="agf-observation">
            Observação
          </label>
          <textarea
            id="agf-observation"
            className="ds-textarea"
            value={values.observation}
            onChange={setField("observation")}
            disabled={mode === "reschedule"}
            aria-invalid={observationMsg ? "true" : undefined}
            aria-describedby={describe(observationMsg && "agf-observation-error")}
          />
          {observationMsg && (
            <p id="agf-observation-error" className="ds-field__error">
              {observationMsg}
            </p>
          )}
        </div>

        {isCreate && (
          <div className="ds-field">
            <span className="ds-label" id="agf-repeat-label">
              Repetir
            </span>
            <div
              className="ds-segmented ds-segmented--block"
              role="radiogroup"
              aria-labelledby="agf-repeat-label"
            >
              {REPEAT_OPTIONS.map((opt) => {
                const active = repeat === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`ds-segmented__item${active ? " is-active" : ""}`}
                    onClick={() => changeRepeat(opt.key)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {isSeries && (
          <div className="ds-field">
            <label className="ds-label" htmlFor="agf-occurrences">
              Quantas vezes
            </label>
            <input
              id="agf-occurrences"
              type="text"
              inputMode="numeric"
              className="ds-input"
              value={values.occurrences}
              onChange={setDigits("occurrences")}
              aria-invalid={occurrencesMsg ? "true" : undefined}
              aria-describedby={describe("agf-occurrences-hint", occurrencesMsg && "agf-occurrences-error")}
            />
            <p id="agf-occurrences-hint" className="ds-field__hint">
              {`De 2 a ${maxOccurrences(repeat)}`}
            </p>
            {occurrencesMsg && (
              <p id="agf-occurrences-error" className="ds-field__error">
                {occurrencesMsg}
              </p>
            )}
          </div>
        )}

        {isSeries && (
          <p className="agf-preview" aria-live="polite" hidden={!preview}>
            {preview}
          </p>
        )}

        {generalError && (
          <p className="ds-field__error agf-general-error" role="alert">
            {generalError}
          </p>
        )}
      </form>
    </Modal>
  );
}

export default function AppointmentFormModal({
  open,
  mode: requestedMode,
  appointment,
  following = false,
  students,
  prefill,
  ownAppointmentIds,
  onClose,
  onSaved,
  onOpenAppointment,
}) {
  if (!open) return null;
  const mode = resolveMode(appointment, requestedMode);
  const canFollow =
    !!following &&
    !!appointment &&
    !!appointment.seriesId &&
    appointment.status === "PENDING" &&
    (mode === "edit" || mode === "reschedule");
  return (
    <FormModal
      key={`${appointment ? appointment.id : "new"}:${mode}:${canFollow}`}
      mode={mode}
      appointment={appointment}
      following={canFollow}
      students={students}
      prefill={prefill}
      ownAppointmentIds={ownAppointmentIds}
      onClose={onClose}
      onSaved={onSaved}
      onOpenAppointment={onOpenAppointment}
    />
  );
}
