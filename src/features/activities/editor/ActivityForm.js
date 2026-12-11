// Create / edit form for the four new activity types (wordBuilder, colorMatch,
// memoryGame, printable). Port of the mobile ActivityTypeForm.tsx.
//   create: <ActivityForm type onCancel onSaved(created|null) onDirtyChange />
//   edit:   <ActivityForm type task onCancel onSaved(task) />
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createActivity, updateTask, uploadTaskMedia, MEDIA_TOO_LARGE_MESSAGE } from "../../../api/tasks";
import { getApiError, messageFor } from "../../../api/client";
import { useToast } from "../../../components/ui/Toast";
import { CATEGORY_OPTIONS, CONTENT_ERROR_FALLBACKS, TONE_OPTIONS, toneStyle } from "../taskUtils";
import useTaskSkills from "../useTaskSkills";
import {
  CONTENT_ERROR_KEY,
  MAX_PROMPT,
  MAX_SKILLS,
  buildContent,
  buildUpdateInput,
  contentToFormValues,
  defaultValues,
  fieldFromApiPath,
  hasPendingUploads,
  hasUpdateChanges,
  resolveMedia,
  validateActivity,
} from "./schema";
import { Field, TextField } from "./controls";
import { ColorMatchFields, MemoryGameFields, PrintableFields, WordBuilderFields } from "./TypeFields";
import "./style.css";

const TYPE_FIELDS = {
  wordBuilder: WordBuilderFields,
  colorMatch: ColorMatchFields,
  memoryGame: MemoryGameFields,
  printable: PrintableFields,
};

const FOCUS_SELECTOR = '[aria-invalid="true"], [data-aed-invalid="true"]';

export function SkillsPicker({ selected, onChange, disabled, error }) {
  const { skills, loading, error: loadError, reload } = useTaskSkills();
  const full = selected.length >= MAX_SKILLS;

  const toggle = (code) => {
    if (selected.includes(code)) onChange(selected.filter((c) => c !== code));
    else if (!full) onChange([...selected, code]);
  };

  return (
    <fieldset className="aed-fieldset">
      <legend className="ds-label">Habilidades</legend>
      {loading ? (
        <p className="ds-field__hint" role="status">
          Carregando habilidades...
        </p>
      ) : loadError ? (
        <div className="aed-skills-error">
          <p className="ds-field__error" role="alert">
            Não foi possível carregar as habilidades.
          </p>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={reload}>
            Tentar novamente
          </button>
        </div>
      ) : (
        <>
          <div className="aed-skills">
            {skills.map((skill) => {
              const checked = selected.includes(skill.code);
              const blocked = !checked && full;
              return (
                <label key={skill.code} className={`aed-check${checked ? " is-checked" : ""}${blocked ? " is-blocked" : ""}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled || blocked}
                    onChange={() => toggle(skill.code)}
                  />
                  <span>{skill.label}</span>
                </label>
              );
            })}
          </div>
          <p className="ds-field__hint">
            {full ? "Limite atingido. " : ""}Escolha até {MAX_SKILLS} habilidades ({selected.length} de {MAX_SKILLS}).
          </p>
        </>
      )}
      {error ? <p className="ds-field__error">{error}</p> : null}
    </fieldset>
  );
}

export function TonePicker({ value, onChange, disabled }) {
  const options = [{ value: "", label: "Automática" }, ...TONE_OPTIONS];
  return (
    <fieldset className="aed-fieldset">
      <legend className="ds-label">Cor da miniatura</legend>
      <div className="aed-tones">
        {options.map((option) => {
          const style = option.value ? toneStyle(option.value) : null;
          return (
            <label key={option.value || "auto"} className="aed-tone">
              <input
                type="radio"
                name="aed-tone"
                value={option.value}
                checked={value === option.value}
                disabled={disabled}
                onChange={() => onChange(option.value)}
              />
              <span className="aed-tone__box">
                <span
                  className="aed-tone__swatch"
                  aria-hidden="true"
                  style={style ? { background: style.background, borderColor: style.icon } : undefined}
                />
                <span className="aed-tone__label">{option.label}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function ActivityForm({ type, task, onCancel, onSaved, onDirtyChange }) {
  const toast = useToast();
  const editing = Boolean(task);
  const [values, setValues] = useState(() => (task ? contentToFormValues(task) : defaultValues()));
  const [touched, setTouched] = useState(() => new Set());
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [stage, setStage] = useState("idle"); // idle | uploading | saving
  const [focusTick, setFocusTick] = useState(0);
  const formRef = useRef(null);
  const bannerRef = useRef(null);
  const savingRef = useRef(false);

  const localErrors = useMemo(() => validateActivity(type, values), [type, values]);
  const pending = stage !== "idle";

  useEffect(() => {
    if (onDirtyChange) onDirtyChange(touched.size > 0);
  }, [touched, onDirtyChange]);

  const touch = (keys) =>
    setTouched((current) => {
      const next = new Set(current);
      keys.forEach((k) => next.add(k));
      return next;
    });

  const touchRow = (root, index) => touch([index === undefined ? root : `${root}.${index}`]);

  const update = (patch) => {
    setValues((current) => ({ ...current, ...patch }));
    touch(Object.keys(patch));
    setServerErrors((current) => {
      const keys = Object.keys(patch);
      const next = {};
      Object.keys(current).forEach((key) => {
        if (key === CONTENT_ERROR_KEY || key === "form") return;
        if (!keys.includes(key.split(".")[0])) next[key] = current[key];
      });
      return next;
    });
  };

  const errorFor = (path) => {
    if (serverErrors[path]) return serverErrors[path];
    const row = path.split(".").slice(0, 2).join(".");
    return submitted || touched.has(path) || touched.has(row) ? localErrors[path] : undefined;
  };

  const formError = serverErrors.form || serverErrors[CONTENT_ERROR_KEY];

  // Focus the first invalid field after a failed submit / server field errors.
  useEffect(() => {
    if (!focusTick || !formRef.current) return;
    const el = formRef.current.querySelector(FOCUS_SELECTOR);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.focus({ preventScroll: true });
    }
  }, [focusTick]);

  useEffect(() => {
    if (formError && bannerRef.current) {
      bannerRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [formError]);

  const showServerError = (err) => {
    const api = getApiError(err);
    const next = {};
    let marked = false;
    Object.entries(api.fieldErrors).forEach(([field, message]) => {
      const path = fieldFromApiPath(field);
      if (path === null) return;
      if (next[path] === undefined) next[path] = message;
      if (path !== CONTENT_ERROR_KEY) marked = true;
    });
    if (marked) {
      next.form = "Revise os campos marcados.";
    } else if (api.code === "INVALID_CONTENT" || (next[CONTENT_ERROR_KEY] !== undefined && api.code !== "INVALID_MEDIA_URL")) {
      next[CONTENT_ERROR_KEY] = "Revise o conteúdo da atividade.";
    } else {
      delete next[CONTENT_ERROR_KEY];
      next.form = messageFor(err, {
        ...CONTENT_ERROR_FALLBACKS,
        default: "Não foi possível salvar a atividade. Tente novamente.",
      });
    }
    setServerErrors(next);
    if (marked) setFocusTick((t) => t + 1);
  };

  const save = async () => {
    if (savingRef.current) return;
    setSubmitted(true);
    setServerErrors({});
    if (Object.keys(validateActivity(type, values)).length > 0) {
      setFocusTick((t) => t + 1);
      return;
    }
    savingRef.current = true;
    setStage(hasPendingUploads(values) ? "uploading" : "saving");
    try {
      const resolved = await resolveMedia(values, uploadTaskMedia);
      setStage("saving");
      if (task) {
        const input = buildUpdateInput(task, type, resolved);
        if (!hasUpdateChanges(input)) {
          toast.info("Nenhuma alteração para salvar.");
          return;
        }
        await updateTask(input);
        toast.success("Atividade atualizada.");
        onSaved(task);
        return;
      }
      const created = await createActivity({
        category: resolved.category,
        type,
        prompt: resolved.prompt.trim(),
        content: buildContent(type, resolved),
        ...(resolved.skills.length > 0 ? { skills: resolved.skills } : {}),
        ...(resolved.theme.trim() ? { theme: resolved.theme.trim() } : {}),
        ...(resolved.tone ? { tone: resolved.tone } : {}),
      });
      toast.success("Atividade criada.");
      onSaved(created);
    } catch (err) {
      if (err && (err.isFileTooLarge || err.code === "FILE_TOO_LARGE")) {
        setServerErrors({ form: MEDIA_TOO_LARGE_MESSAGE });
      } else {
        showServerError(err);
      }
    } finally {
      savingRef.current = false;
      setStage("idle");
    }
  };

  const TypeFields = TYPE_FIELDS[type];
  const fieldsProps = { values, update, touchRow, errorFor, disabled: pending };

  return (
    <form
      ref={formRef}
      className="aed-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {formError ? (
        <div className="aed-banner" role="alert" ref={bannerRef}>
          {formError}
        </div>
      ) : null}

      <section className="ds-card aed-card" aria-label="Dados da atividade">
        <TextField
          label="Instrução para a criança"
          required
          multiline
          value={values.prompt}
          onChange={(prompt) => update({ prompt })}
          error={errorFor("prompt")}
          maxLength={MAX_PROMPT}
          placeholder="Ex.: Forme a palavra da figura"
          disabled={pending}
        />
        <Field label="Categoria" required error={errorFor("category")}>
          {(aria) => (
            <select
              {...aria}
              className="ds-select"
              value={values.category}
              disabled={pending}
              onChange={(e) => update({ category: e.target.value })}
            >
              <option value="" disabled>
                Escolha a categoria
              </option>
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </section>

      <section className="ds-card aed-card" aria-label="Conteúdo">
        <TypeFields {...fieldsProps} />
      </section>

      <section className="ds-card aed-card" aria-label="Classificação">
        <SkillsPicker
          selected={values.skills}
          onChange={(skills) => update({ skills })}
          disabled={pending}
          error={errorFor("skills")}
        />
        <TextField
          label="Tema"
          value={values.theme}
          onChange={(theme) => update({ theme })}
          error={errorFor("theme")}
          maxLength={60}
          placeholder="Ex.: Animais"
          autoComplete="off"
          disabled={pending}
        />
        <TonePicker value={values.tone} onChange={(tone) => update({ tone })} disabled={pending} />
      </section>

      <div className="ds-action-bar aed-action-bar">
        <span className="aed-action-status" role="status" aria-live="polite">
          {stage === "uploading" ? "Enviando imagens..." : ""}
        </span>
        <button type="button" className="ds-btn ds-btn--secondary" onClick={onCancel} disabled={pending}>
          Cancelar
        </button>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={pending} aria-busy={pending}>
          {stage === "uploading" ? "Enviando..." : stage === "saving" ? "Salvando..." : editing ? "Salvar alterações" : "Salvar atividade"}
        </button>
      </div>
    </form>
  );
}
