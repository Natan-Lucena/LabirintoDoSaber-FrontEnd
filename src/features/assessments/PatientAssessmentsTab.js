// Seam: rendered by the patient detail page as a tab panel. Props: { student, canEdit, isOwner }.
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listScaleApplications, listAnamneseResponsesForStudent } from "../../api/scales";
import { messageFor } from "../../api/client";
import { formatDate } from "../../lib/dates";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { BandBadge, applicationDate, applyPath, isDraft, resultPath } from "./helpers";
import "./assessments.css";

function newestAnamnese(list) {
  let best = null;
  for (const r of list) {
    if (!r || !r.answeredAt) continue;
    if (!best || new Date(r.answeredAt) > new Date(best.answeredAt)) best = r;
  }
  return best;
}

export default function PatientAssessmentsTab({ student, canEdit }) {
  const navigate = useNavigate();
  const studentId = student && student.id;
  const [scales, setScales] = useState({ status: "loading", items: [], error: "" });
  const [anam, setAnam] = useState({ status: "loading", latest: null });

  const loadScales = useCallback(() => {
    if (!studentId) return () => {};
    let alive = true;
    setScales({ status: "loading", items: [], error: "" });
    listScaleApplications({ studentId })
      .then((items) => alive && setScales({ status: "ok", items, error: "" }))
      .catch((err) =>
        alive &&
        setScales({ status: "error", items: [], error: messageFor(err, { default: "Não foi possível carregar as escalas" }) })
      );
    return () => {
      alive = false;
    };
  }, [studentId]);

  useEffect(() => loadScales(), [loadScales]);

  useEffect(() => {
    if (!studentId) return undefined;
    let alive = true;
    setAnam({ status: "loading", latest: null });
    listAnamneseResponsesForStudent(studentId)
      .then((list) => alive && setAnam({ status: "ok", latest: newestAnamnese(list) }))
      .catch(() => alive && setAnam({ status: "error", latest: null }));
    return () => {
      alive = false;
    };
  }, [studentId]);

  if (!student || !studentId) return null;

  return (
    <div className="asm-tab">
      {canEdit && (
        <div className="asm-tab__top">
          <button
            type="button"
            className="ds-btn ds-btn--primary"
            onClick={() => navigate(`/avaliacoes?studentId=${studentId}`)}
          >
            Nova avaliação
          </button>
        </div>
      )}

      <section className="ds-section" aria-labelledby="asm-tab-scales">
        <h2 className="ds-section-title" id="asm-tab-scales">Escalas aplicadas</h2>
        {scales.status === "loading" && <LoadingState message="Carregando as escalas" />}
        {scales.status === "error" && (
          <ErrorState title="Não foi possível carregar as escalas" onRetry={loadScales} />
        )}
        {scales.status === "ok" && scales.items.length === 0 && <EmptyState title="Nenhuma escala aplicada" />}
        {scales.status === "ok" && scales.items.length > 0 && (
          <ul className="asm-list">
            {scales.items.map((app) => (
              <li key={app.id} className="ds-card asm-row">
                <div className="asm-row__main">
                  <p className="asm-row__title">{app.templateName}</p>
                  <p className="asm-row__meta">
                    {[applicationDate(app), isDraft(app) ? "Rascunho" : null].filter(Boolean).join(" · ")}
                  </p>
                  <BandBadge band={app.score && app.score.band} partial={app.score && app.score.partial} />
                </div>
                <button
                  type="button"
                  className={`ds-btn ${isDraft(app) ? "ds-btn--primary" : "ds-btn--secondary"}`}
                  onClick={() => navigate(isDraft(app) ? applyPath(app) : resultPath(app))}
                >
                  {isDraft(app) ? "Continuar" : "Ver resultado"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ds-section" aria-labelledby="asm-tab-anam">
        <h2 className="ds-section-title" id="asm-tab-anam">Anamnese</h2>
        {anam.status === "loading" && <LoadingState message="Carregando a anamnese" />}
        {anam.status === "ok" && !anam.latest && <EmptyState title="Nenhuma anamnese" />}
        {anam.status === "error" && <EmptyState title="Nenhuma anamnese" />}
        {anam.status === "ok" && anam.latest && (
          <div className="ds-card asm-row">
            <div className="asm-row__main">
              <p className="asm-row__title">Anamnese</p>
              <p className="asm-row__meta">Última em {formatDate(anam.latest.answeredAt)}</p>
            </div>
            <button
              type="button"
              className="ds-btn ds-btn--secondary"
              onClick={() =>
                navigate(`/alunos/${student.id}/anamnese/sintese?responseId=${anam.latest.id}`)
              }
            >
              Ver síntese
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

export { PatientAssessmentsTab };
