import React from "react";
import { ErrorState } from "../../../components/ui/StateBlocks";
import { taskIconKind } from "../taskUtils";
import { UNAVAILABLE_TASK_LABEL, taskRowMeta, taskTitle } from "./contentUtils";
import "./content.css";

const TaskGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M6 3H14L19 8V21H6C5.44772 21 5 20.5523 5 20V4C5 3.44772 5.44772 3 6 3Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M14 3V8H19" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M9 12H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M9 16H13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/**
 * Rows for resolved tasks. `ids` keeps the group order; `byId[id]` is a Task or null
 * (unavailable: shown as a non-clickable "Atividade indisponível" row).
 */
export default function ResolvedTaskList({ ids, byId, loading, error, onRetry, onOpen, emptyText }) {
  if (error) {
    return (
      <ErrorState
        title="Não foi possível carregar as atividades"
        message="Verifique sua conexão e tente novamente."
        onRetry={onRetry}
      />
    );
  }
  if (loading) {
    return (
      <div className="acn-task-list" aria-busy="true">
        <span className="ds-skeleton ds-skeleton--card" />
        <span className="ds-skeleton ds-skeleton--card" />
      </div>
    );
  }
  if (!ids || ids.length === 0) {
    return <p className="acn-empty-text">{emptyText || "Sem atividades"}</p>;
  }
  return (
    <ul className="acn-task-list">
      {ids.map((id) => {
        const task = byId[id];
        if (!task) {
          return (
            <li key={id} className="acn-task-row acn-task-row--unavailable">
              <span className="acn-task-icon" aria-hidden="true">
                <TaskGlyph />
              </span>
              <span className="acn-task-text">
                <span className="acn-task-title">{UNAVAILABLE_TASK_LABEL}</span>
                <span className="acn-task-meta">Não está mais acessível para você.</span>
              </span>
            </li>
          );
        }
        return (
          <li key={id}>
            <button
              type="button"
              className="acn-task-row acn-task-row--button"
              data-kind={taskIconKind(task)}
              onClick={() => onOpen && onOpen(task)}
            >
              <span className="acn-task-icon" aria-hidden="true">
                <TaskGlyph />
              </span>
              <span className="acn-task-text">
                <span className="acn-task-title">{taskTitle(task)}</span>
                <span className="acn-task-meta">{taskRowMeta(task)}</span>
              </span>
              <span className="acn-task-arrow" aria-hidden="true">
                ›
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
