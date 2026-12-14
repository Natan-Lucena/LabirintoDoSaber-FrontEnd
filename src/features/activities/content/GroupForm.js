// Group create / edit form (mobile NewGroupScreen parity). Used by /GroupActivities
// ("Usar atividades existentes"), /GroupDetails and /ManageGroup (edit in a Modal).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { messageFor } from "../../../api/client";
import { createGroup, updateGroup } from "../../../api/content";
import { getTask, listTasks } from "../../../api/tasks";
import { useToast } from "../../../components/ui/Toast";
import { ErrorState, LoadingState } from "../../../components/ui/StateBlocks";
import {
  CATEGORY_OPTIONS,
  CONTENT_ERROR_FALLBACKS,
  excludePrintables,
  isPrintableTask,
} from "../taskUtils";
import { UNAVAILABLE_TASK_LABEL, mapLimit, taskRowMeta, taskTitle } from "./contentUtils";
import "./content.css";

const PARALLEL = 6;

/**
 * Props:
 *  - group: TaskGroup to edit (omit to create)
 *  - variant: "page" (sticky ds-action-bar) | "modal" (inline buttons)
 *  - onSaved(group): called after a successful save (created group, or the edited one)
 *  - onCancel(): "Cancelar"
 *  - idPrefix: unique prefix for the input ids
 */
export default function GroupForm({
  group,
  variant = "page",
  onSaved,
  onCancel,
  idPrefix = "acn-group",
}) {
  const toast = useToast();
  const nameRef = useRef(null);
  const editing = Boolean(group && group.id);

  const [name, setName] = useState(editing ? group.name || "" : "");
  const [category, setCategory] = useState(editing ? group.category || "reading" : "reading");
  const [selected, setSelected] = useState(editing ? [...(group.tasksIds || [])] : []);
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]); // [{ id, task|null }]
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [nameError, setNameError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Own, non-printable activities + (edit) the group's tasks that are not in that list.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    (async () => {
      try {
        const all = await listTasks();
        const own = excludePrintables(all);
        const known = new Set(all.map((t) => t.id));
        const groupIds = editing ? group.tasksIds || [] : [];
        const extraIds = groupIds.filter((id) => !known.has(id));
        const extras = await mapLimit(extraIds, PARALLEL, async (id) => {
          try {
            return { id, task: await getTask(id) };
          } catch (err) {
            return { id, task: null };
          }
        });
        if (cancelled) return;
        const extraRows = extras.filter((row) => !row.task || !isPrintableTask(row.task));
        // A printable can never be saved into a group (400 PRINTABLE_NOT_PLAYABLE).
        const droppedIds = extras.filter((row) => row.task && isPrintableTask(row.task)).map((r) => r.id);
        setRows([...own.map((task) => ({ id: task.id, task })), ...extraRows]);
        if (droppedIds.length > 0) {
          setSelected((prev) => prev.filter((id) => !droppedIds.includes(id)));
        }
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setLoadError(true);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, editing, group && group.id]);

  const visibleRows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return rows;
    return rows.filter((row) => taskTitle(row.task).toLocaleLowerCase().includes(term));
  }, [rows, search]);

  const toggle = useCallback((id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("Informe o nome do grupo");
      if (nameRef.current) nameRef.current.focus();
      return;
    }
    setNameError("");
    setSaving(true);
    try {
      if (editing) {
        await updateGroup({ id: group.id, name: trimmed, category, tasksIds: selected });
        toast.success("Grupo atualizado.");
        if (onSaved) onSaved({ ...group, name: trimmed, category, tasksIds: selected });
      } else {
        const created = await createGroup({ name: trimmed, category, tasksIds: selected });
        toast.success("Grupo criado.");
        if (onSaved) onSaved(created);
      }
    } catch (err) {
      setFormError(
        messageFor(err, {
          ...CONTENT_ERROR_FALLBACKS,
          default: editing ? "Não foi possível salvar o grupo." : "Não foi possível criar o grupo.",
        })
      );
      setSaving(false);
    }
  };

  const actions = (
    <>
      <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={onCancel} disabled={saving}>
        Cancelar
      </button>
      <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg" disabled={saving} aria-busy={saving}>
        {saving ? "Salvando..." : editing ? "Salvar" : "Criar Grupo"}
      </button>
    </>
  );

  const nameId = `${idPrefix}-name`;

  return (
    <form className="acn-form" onSubmit={handleSubmit} noValidate>
      {formError && (
        <div className="acn-form-error" role="alert">
          {formError}
        </div>
      )}

      <div className="ds-field">
        <label className="ds-label" htmlFor={nameId}>
          Nome do Grupo *
        </label>
        <input
          id={nameId}
          ref={nameRef}
          type="text"
          className="ds-input"
          value={name}
          maxLength={100}
          placeholder="Ex: Fonemas Funcionais"
          aria-invalid={nameError ? "true" : undefined}
          aria-describedby={nameError ? `${nameId}-error` : undefined}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError) setNameError("");
          }}
        />
        {nameError && (
          <p className="ds-field__error" id={`${nameId}-error`}>
            {nameError}
          </p>
        )}
      </div>

      <div className="ds-field">
        <span className="ds-label" id={`${idPrefix}-category-label`}>
          Categoria *
        </span>
        <div className="acn-chips" role="group" aria-labelledby={`${idPrefix}-category-label`}>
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

      <section className="acn-picker" aria-labelledby={`${idPrefix}-tasks-title`}>
        <h2 className="acn-picker-title" id={`${idPrefix}-tasks-title`}>
          Atividades do grupo
          {selected.length > 0 && <span className="acn-picker-count"> · {selected.length} selecionada(s)</span>}
        </h2>
        <input
          type="search"
          className="ds-input"
          placeholder="Buscar atividades"
          aria-label="Buscar atividades"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {loading ? (
          <LoadingState message="Carregando atividades..." />
        ) : loadError ? (
          <ErrorState
            message="Não foi possível carregar as atividades."
            onRetry={() => setAttempt((n) => n + 1)}
          />
        ) : rows.length === 0 ? (
          <p className="acn-empty-text">Você ainda não tem atividades para adicionar.</p>
        ) : visibleRows.length === 0 ? (
          <p className="acn-empty-text">Nenhuma atividade encontrada.</p>
        ) : (
          <ul className="acn-check-list">
            {visibleRows.map((row) => {
              const checked = selected.includes(row.id);
              const inputId = `${idPrefix}-task-${row.id}`;
              return (
                <li key={row.id}>
                  <label className={`acn-check-row${checked ? " is-checked" : ""}`} htmlFor={inputId}>
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(row.id)}
                    />
                    <span className="acn-check-text">
                      <span className="acn-check-title">
                        {row.task ? taskTitle(row.task) : UNAVAILABLE_TASK_LABEL}
                      </span>
                      <span className="acn-check-meta">
                        {row.task ? taskRowMeta(row.task) : "Mantida no grupo ao salvar"}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {variant === "page" ? (
        <div className="ds-action-bar acn-form-actions">{actions}</div>
      ) : (
        <div className="acn-form-actions acn-form-actions--inline">{actions}</div>
      )}
    </form>
  );
}
