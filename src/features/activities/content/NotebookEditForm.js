// Edit form for a notebook: "Nome do Caderno *" (= description), category, groups.
import React, { useEffect, useRef, useState } from "react";
import { messageFor } from "../../../api/client";
import { listMyGroups, updateNotebook } from "../../../api/content";
import { useToast } from "../../../components/ui/Toast";
import { ErrorState, LoadingState } from "../../../components/ui/StateBlocks";
import { CATEGORY_LABELS, CATEGORY_OPTIONS, CONTENT_ERROR_FALLBACKS } from "../taskUtils";
import "./content.css";

/**
 * Props: notebook (TaskNotebook), taskGroups (TaskGroup[] currently in it),
 * onSaved(), onCancel().
 */
export default function NotebookEditForm({ notebook, taskGroups, onSaved, onCancel }) {
  const toast = useToast();
  const nameRef = useRef(null);
  const [description, setDescription] = useState(notebook.description || "");
  const [category, setCategory] = useState(notebook.category || "reading");
  const [selected, setSelected] = useState(() => (taskGroups || []).map((g) => g.id));
  const [myGroups, setMyGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [nameError, setNameError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    listMyGroups()
      .then((groups) => {
        if (cancelled) return;
        setMyGroups(groups);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError(true);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Groups already in the notebook first (they may belong to a colleague), then my other groups.
  const current = taskGroups || [];
  const currentIds = new Set(current.map((g) => g.id));
  const options = [...current, ...myGroups.filter((g) => !currentIds.has(g.id))];

  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    const trimmed = description.trim();
    if (!trimmed) {
      setNameError("Informe o nome do caderno");
      if (nameRef.current) nameRef.current.focus();
      return;
    }
    setNameError("");
    if (selected.length === 0) {
      setFormError("Selecione pelo menos um grupo.");
      return;
    }
    setSaving(true);
    try {
      await updateNotebook({
        taskNotebookId: notebook.id,
        description: trimmed,
        category,
        taskGroupsIds: selected,
      });
      toast.success("Caderno atualizado.");
      if (onSaved) onSaved();
    } catch (err) {
      setFormError(
        messageFor(err, { ...CONTENT_ERROR_FALLBACKS, default: "Não foi possível salvar o caderno." })
      );
      setSaving(false);
    }
  };

  return (
    <form className="acn-form" onSubmit={handleSubmit} noValidate>
      {formError && (
        <div className="acn-form-error" role="alert">
          {formError}
        </div>
      )}

      <div className="ds-field">
        <label className="ds-label" htmlFor="acn-nb-name">
          Nome do Caderno *
        </label>
        <input
          id="acn-nb-name"
          ref={nameRef}
          type="text"
          className="ds-input"
          value={description}
          maxLength={100}
          aria-invalid={nameError ? "true" : undefined}
          aria-describedby={nameError ? "acn-nb-name-error" : undefined}
          onChange={(e) => {
            setDescription(e.target.value);
            if (nameError) setNameError("");
          }}
        />
        {nameError && (
          <p className="ds-field__error" id="acn-nb-name-error">
            {nameError}
          </p>
        )}
      </div>

      <div className="ds-field">
        <span className="ds-label" id="acn-nb-category-label">
          Categoria *
        </span>
        <div className="acn-chips" role="group" aria-labelledby="acn-nb-category-label">
          {CATEGORY_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`ds-chip${category === option.value ? " is-active" : ""}`}
              aria-pressed={category === option.value}
              onClick={() => setCategory(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <section className="acn-picker" aria-labelledby="acn-nb-groups-title">
        <h2 className="acn-picker-title" id="acn-nb-groups-title">
          Grupos do caderno
        </h2>
        {loading ? (
          <LoadingState message="Carregando grupos..." />
        ) : loadError ? (
          <ErrorState message="Não foi possível carregar os grupos." onRetry={() => setAttempt((n) => n + 1)} />
        ) : options.length === 0 ? (
          <p className="acn-empty-text">Nenhum grupo disponível.</p>
        ) : (
          <ul className="acn-check-list">
            {options.map((group) => {
              const checked = selected.includes(group.id);
              const inputId = `acn-nb-group-${group.id}`;
              return (
                <li key={group.id}>
                  <label className={`acn-check-row${checked ? " is-checked" : ""}`} htmlFor={inputId}>
                    <input id={inputId} type="checkbox" checked={checked} onChange={() => toggle(group.id)} />
                    <span className="acn-check-text">
                      <span className="acn-check-title">{group.name || "Grupo sem nome"}</span>
                      <span className="acn-check-meta">
                        {CATEGORY_LABELS[group.category] || group.category}
                        {" · "}
                        {(group.tasksIds || []).length} atividade(s)
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="acn-form-actions acn-form-actions--inline">
        <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={onCancel} disabled={saving}>
          Cancelar
        </button>
        <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg" disabled={saving} aria-busy={saving}>
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}
