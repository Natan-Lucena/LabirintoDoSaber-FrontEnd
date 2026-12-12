import React, { useState } from "react";
import { TOPIC_SUGGESTIONS, normalizeTopic } from "./studentForm";
import "./studentForm.css";

/**
 * learningTopics list editor. Props: idPrefix ("csm" | "es"), value (string[] selected),
 * onChange(string[]), error, knownTopics (topics already on the record: always shown as chips).
 * Chips are toggle buttons (aria-pressed); "Outro objetivo" + "Adicionar" (or Enter) adds a new one.
 */
export default function TopicsField({ idPrefix, value, onChange, error, knownTopics = [] }) {
  const [draft, setDraft] = useState("");
  const [added, setAdded] = useState([]);

  const selected = value || [];
  const key = (t) => normalizeTopic(t).toLowerCase();

  const chips = [];
  const seen = new Set();
  [...TOPIC_SUGGESTIONS, ...knownTopics, ...added, ...selected].forEach((t) => {
    const n = normalizeTopic(t);
    if (!n || seen.has(key(n))) return;
    seen.add(key(n));
    chips.push(n);
  });

  const isOn = (t) => selected.some((s) => key(s) === key(t));

  const toggle = (t) => {
    if (isOn(t)) onChange(selected.filter((s) => key(s) !== key(t)));
    else onChange([...selected, t]);
  };

  const add = () => {
    const n = normalizeTopic(draft);
    if (!n) return;
    if (!isOn(n)) {
      const existing = chips.find((c) => key(c) === key(n));
      const label = existing || n;
      if (!existing) setAdded((prev) => [...prev, label]);
      onChange([...selected, label]);
    }
    setDraft("");
  };

  const inputId = `${idPrefix}-topic`;
  const errId = `${idPrefix}-topics-error`;

  return (
    <div className="sf-topics">
      <span className="ds-label" id={`${idPrefix}-topics-label`}>
        Objetivos do acompanhamento
      </span>
      <div className="sf-topics__chips" role="group" aria-labelledby={`${idPrefix}-topics-label`}>
        {chips.map((t) => (
          <button
            key={key(t)}
            type="button"
            className="ds-chip sf-topics__chip"
            aria-pressed={isOn(t) ? "true" : "false"}
            onClick={() => toggle(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="sf-topics__add">
        <div className="ds-field sf-topics__input">
          <label className="ds-label" htmlFor={inputId}>
            Outro objetivo
          </label>
          <input
            id={inputId}
            className="ds-input"
            type="text"
            value={draft}
            maxLength={100}
            autoComplete="off"
            placeholder="Ex.: Coordenação motora"
            aria-invalid={error ? "true" : undefined}
            aria-describedby={error ? errId : undefined}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
        </div>
        <button
          type="button"
          className="ds-btn ds-btn--secondary sf-topics__btn"
          onClick={add}
          disabled={!normalizeTopic(draft)}
        >
          Adicionar
        </button>
      </div>
      {error && (
        <p id={errId} className="ds-field__error">
          {error}
        </p>
      )}
    </div>
  );
}
