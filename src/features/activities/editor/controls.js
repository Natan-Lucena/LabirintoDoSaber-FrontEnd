// Small form controls shared by the activity editor (create / edit). Prefix aed-.
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { MAX_MEDIA_SIZE_BYTES, MEDIA_TOO_LARGE_MESSAGE } from "../../../api/tasks";

/** Label + control + hint + error, wired with ids. `children(props)` receives the aria props. */
export function Field({ label, required, hint, error, children, className = "" }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`ds-field aed-field${className ? ` ${className}` : ""}`}>
      <label className="ds-label" htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {children({ id, "aria-invalid": error ? "true" : undefined, "aria-describedby": describedBy })}
      {hint ? (
        <p id={hintId} className="ds-field__hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="ds-field__error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TextField({ label, required, hint, error, value, onChange, multiline, rows, ...rest }) {
  return (
    <Field label={label} required={required} hint={hint} error={error}>
      {(aria) =>
        multiline ? (
          <textarea
            {...aria}
            {...rest}
            className="ds-textarea"
            rows={rows || 3}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        ) : (
          <input
            {...aria}
            {...rest}
            type="text"
            className="ds-input"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        )
      }
    </Field>
  );
}

/** Radio-group semantics on pill buttons (roving tabindex + arrow keys). */
export function SegmentedRadio({ label, options, value, onChange, disabled }) {
  const refs = useRef([]);
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const onKeyDown = (e, index) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (index + dir + options.length) % options.length;
    onChange(options[next].value);
    if (refs.current[next]) refs.current[next].focus();
  };
  return (
    <div className="ds-segmented aed-segmented" role="radiogroup" aria-label={label}>
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={index === activeIndex ? 0 : -1}
            className={`ds-segmented__item${checked ? " is-active" : ""}`}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function usePreviewUrl(file) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  return url;
}

/**
 * One media field (image or audio). `media` = { url?, file }. `url` is what is
 * already stored (edit); `file` is a new pick, uploaded at save time.
 * Removing a new pick goes back to the stored one; removing the stored one
 * clears it (the content is rebuilt without it).
 */
export function MediaSlot({ kind, label, media, onChange, disabled, error }) {
  const inputId = useId();
  const [localError, setLocalError] = useState("");
  const preview = usePreviewUrl(media.file);
  const isImage = kind === "image";
  const hasStored = Boolean(media.url) && !media.file;
  const shownError = localError || error;

  const pick = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_MEDIA_SIZE_BYTES) {
      setLocalError(MEDIA_TOO_LARGE_MESSAGE);
      return;
    }
    setLocalError("");
    onChange({ url: media.url, file });
  };

  const lower = label.toLocaleLowerCase("pt-BR");
  const describedBy = shownError ? `${inputId}-err` : undefined;

  return (
    <div className="aed-media">
      <span className="ds-label">{label}</span>
      {hasStored ? (
        <div className="aed-media__current">
          {isImage ? (
            <img className="aed-media__img" src={media.url} alt={`${label} atual`} />
          ) : (
            <audio className="aed-media__audio" controls src={media.url} aria-label={`${label} atual`} />
          )}
          <button
            type="button"
            className="ds-btn ds-btn--ghost ds-btn--sm"
            aria-label={`Remover ${lower} atual`}
            disabled={disabled}
            onClick={() => onChange({ file: null })}
          >
            Remover
          </button>
        </div>
      ) : null}
      {media.file ? (
        <div className="aed-media__current">
          {isImage && preview ? (
            <img className="aed-media__img" src={preview} alt={`Prévia: ${label}`} />
          ) : null}
          {!isImage && preview ? (
            <audio className="aed-media__audio" controls src={preview} aria-label={`Prévia: ${label}`} />
          ) : null}
          <span className="aed-media__name">{media.file.name}</span>
          <button
            type="button"
            className="ds-btn ds-btn--ghost ds-btn--sm"
            aria-label={`Remover ${lower} escolhido`}
            disabled={disabled}
            onClick={() => onChange({ url: media.url, file: null })}
          >
            Remover
          </button>
        </div>
      ) : null}
      <div className="aed-media__pick">
        <label
          htmlFor={inputId}
          className={`ds-btn ds-btn--secondary ds-btn--sm aed-media__btn${disabled ? " is-disabled" : ""}`}
        >
          {media.file || hasStored ? (isImage ? "Trocar imagem" : "Trocar áudio") : isImage ? "Escolher imagem" : "Escolher áudio"}
        </label>
        <input
          id={inputId}
          className="aed-media__input"
          type="file"
          accept={isImage ? "image/*" : "audio/*"}
          disabled={disabled}
          aria-invalid={shownError ? "true" : undefined}
          aria-describedby={describedBy}
          onChange={pick}
        />
      </div>
      {shownError ? (
        <p id={describedBy} className="ds-field__error">
          {shownError}
        </p>
      ) : null}
    </div>
  );
}
