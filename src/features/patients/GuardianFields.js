import React from "react";
import { maskPhone } from "./studentForm";
import "./studentForm.css";

/**
 * "Responsável (opcional)" block shared by the create modal and the edit page.
 * Props: idPrefix ("csm" | "es"), values { guardianName, guardianPhone, guardianRelationship },
 * errors { [field]: message }, onChange(field, value), showTitle (default true), children
 * (extra actions, e.g. "Remover responsável").
 */
export default function GuardianFields({
  idPrefix,
  values,
  errors = {},
  onChange,
  showTitle = true,
  children,
}) {
  const field = (key, label, extra = {}) => {
    const id = `${idPrefix}-${key}`;
    const error = errors[key];
    return (
      <div className="ds-field">
        <label className="ds-label" htmlFor={id}>
          {label}
        </label>
        <input
          id={id}
          className="ds-input"
          type="text"
          value={values[key] || ""}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) =>
            onChange(key, extra.mask ? extra.mask(e.target.value) : e.target.value)
          }
          {...extra.input}
        />
        {error && (
          <p id={`${id}-error`} className="ds-field__error">
            {error}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="sf-guardian">
      {showTitle && <h3 className="sf-guardian__title">Responsável (opcional)</h3>}
      <div className="sf-guardian__grid">
        {field("guardianName", "Nome do responsável", {
          input: { autoComplete: "off", maxLength: 120 },
        })}
        {field("guardianPhone", "Telefone do responsável", {
          mask: maskPhone,
          input: { inputMode: "tel", placeholder: "(99) 99999-9999", autoComplete: "off" },
        })}
        <div className="sf-guardian__wide">
          {field("guardianRelationship", "Parentesco", {
            input: { placeholder: "Mãe, pai, avó…", autoComplete: "off", maxLength: 60 },
          })}
        </div>
      </div>
      {children}
    </div>
  );
}
