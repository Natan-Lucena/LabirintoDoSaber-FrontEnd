// "Recomendado para {nome}" block. Recommendations come from the server; never computed here.
import React from "react";
import { listRecommendedTasks } from "../../../api/tasks";
import { getApiError } from "../../../api/client";
import { taskIconKind, taskMetadata, toneStyle } from "../taskUtils";
import { TaskCard } from "./CatalogCard";
import { taskIcon, SparkIcon } from "./icons";

export default function RecommendedBlock({ studentId, firstName, onOpen, onStart, onInvalidContext }) {
  const [state, setState] = React.useState({ status: "loading", items: [] });
  const invalidRef = React.useRef(onInvalidContext);
  invalidRef.current = onInvalidContext;

  React.useEffect(() => {
    let cancelled = false;
    setState({ status: "loading", items: [] });
    listRecommendedTasks(studentId)
      .then((items) => {
        if (!cancelled) setState({ status: "ready", items });
      })
      .catch((err) => {
        if (cancelled) return;
        const { status } = getApiError(err);
        if (status === 403 || status === 404) invalidRef.current && invalidRef.current();
        setState({ status: "hidden", items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  if (state.status === "hidden") return null;
  const name = firstName || "paciente";

  if (state.status === "loading") {
    return (
      <section className="atv-section" aria-busy="true">
        <div className="ds-skeleton atv-reco-skeleton" />
      </section>
    );
  }

  if (state.items.length === 0) {
    return (
      <section className="atv-section">
        <p className="atv-reco-empty">Ainda não há recomendação para {name}.</p>
      </section>
    );
  }

  const [first, ...others] = state.items;
  const tone = toneStyle(first.tone);
  return (
    <section className="atv-section" aria-label={`Recomendação para ${name}`}>
      <div className="atv-reco" style={{ background: tone.background }}>
        <span className="atv-reco-icon" style={{ color: tone.icon }}>
          {taskIcon(taskIconKind(first), { size: 28 })}
        </span>
        <div className="atv-reco-text">
          <p className="atv-reco-eyebrow" style={{ color: tone.icon }}>
            <SparkIcon size={14} /> Recomendado para {name}
          </p>
          <h2 className="atv-reco-title">{first.title}</h2>
          <p className="atv-reco-meta">{taskMetadata(first)}</p>
          {first.reason ? <p className="atv-reco-reason">{first.reason}</p> : null}
        </div>
        <button type="button" className="ds-btn ds-btn--primary atv-reco-btn" onClick={() => onStart(first)}>
          Iniciar atividade
        </button>
      </div>
      {others.length > 0 ? (
        <>
          <h2 className="ds-section-title atv-section-title">Outras para {name}</h2>
          <div className="atv-reco-row">
            {others.map((item) => (
              <div className="atv-reco-cell" key={item.id}>
                <TaskCard item={item} onOpen={onOpen} />
              </div>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
