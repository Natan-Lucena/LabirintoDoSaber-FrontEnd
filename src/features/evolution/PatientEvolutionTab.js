// Tab panel "Evolução" of the patient detail page (B3 "Evolução recente" + B5 shortcut).
// Props: { student, canEdit, isOwner }. No header/NavBar: it lives inside another page's tab.
import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { listEvolutions, listPendingEvolutions } from "../../api/evolution";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { formatDate } from "../../lib/dates";
import EvolutionSummaryCard from "./EvolutionSummaryCard";
import "./evolution-read.css";

// canEdit / isOwner are accepted but intentionally unused: archived patients keep "Registrar
// evolução" for already-existing pending sessions (gap-e5 §6.5) and shared colleagues may
// register evolutions, so the shortcut shows whenever pending sessions exist.
// eslint-disable-next-line no-unused-vars
export default function PatientEvolutionTab({ student, canEdit, isOwner }) {
  const navigate = useNavigate();
  const studentId = student && student.id;
  const [recent, setRecent] = useState({ status: "loading", items: [] });
  const [pending, setPending] = useState([]);

  const loadRecent = useCallback(() => {
    setRecent({ status: "loading", items: [] });
    listEvolutions({ studentId, limit: 2 })
      .then((items) => setRecent({ status: "ok", items }))
      .catch(() => setRecent({ status: "error", items: [] }));
  }, [studentId]);

  useEffect(() => {
    if (!studentId) return undefined;
    let active = true;
    loadRecent();
    listPendingEvolutions()
      .then((all) => {
        if (active) setPending(all.filter((p) => p.studentId === studentId));
      })
      .catch(() => {
        if (active) setPending([]);
      });
    return () => {
      active = false;
    };
  }, [studentId, loadRecent]);

  const first = pending[0];
  const register = () =>
    navigate(`/evolucao/sessao/${first.sessionId}`, {
      state: { studentId, studentName: student.name, from: "patient" },
    });

  return (
    <div className="ds-stack">
      {first && (
        <section className="ds-card evr-highlight">
          {pending.length > 1 ? (
            <p className="evr-highlight__title">{pending.length} sessões sem evolução</p>
          ) : null}
          <p className="evr-highlight__meta">
            {first.sessionName} · {formatDate(first.finishedAt)}
          </p>
          <div className="ds-row">
            <button
              type="button"
              className="ds-btn ds-btn--primary"
              aria-label={`Registrar evolução de ${student.name}`}
              onClick={register}
            >
              Registrar evolução
            </button>
            {pending.length > 1 && (
              <button
                type="button"
                className="ds-btn ds-btn--secondary"
                onClick={() => navigate("/evolucao")}
              >
                Ver todas as pendências
              </button>
            )}
          </div>
        </section>
      )}

      <section className="ds-stack" aria-label="Evolução recente">
        <div className="evr-block-head">
          <h3 className="ds-section-title">Evolução recente</h3>
          <Link
            to={`/alunos/${studentId}/prontuario`}
            state={{ studentName: student.name }}
            className="ds-btn ds-btn--secondary ds-btn--sm"
          >
            Ver prontuário
          </Link>
        </div>
        {recent.status === "loading" && <LoadingState message="Carregando a evolução" />}
        {recent.status === "error" && (
          <ErrorState message="Não foi possível carregar a evolução" onRetry={loadRecent} />
        )}
        {recent.status === "ok" && recent.items.length === 0 && (
          <EmptyState title="Sem evolução registrada" />
        )}
        {recent.status === "ok" &&
          recent.items.map((s) => <EvolutionSummaryCard key={s.id} summary={s} compact />)}
      </section>
    </div>
  );
}

export { PatientEvolutionTab };
