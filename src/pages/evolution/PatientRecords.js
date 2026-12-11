// B3 prontuario: /alunos/:studentId/prontuario (list of the patient's evolutions).
import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { listEvolutions, findStudentName } from "../../api/evolution";
import { messageFor, isRetryable } from "../../api/client";
import EvolutionSummaryCard from "../../features/evolution/EvolutionSummaryCard";
import "../../features/evolution/evolution-read.css";

const PAGE_LIMIT = 50;

export default function PatientRecordsPage() {
  const { studentId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const stateName = location.state && location.state.studentName;
  const [name, setName] = useState(stateName || "");
  const [state, setState] = useState({ status: "loading", items: [], err: null });

  const load = useCallback(() => {
    setState({ status: "loading", items: [], err: null });
    listEvolutions({ studentId })
      .then((items) => setState({ status: "ok", items, err: null }))
      .catch((err) => setState({ status: "error", items: [], err }));
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (stateName) return undefined;
    let active = true;
    findStudentName(studentId)
      .then((n) => {
        if (active && n) setName(n);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [studentId, stateName]);

  const goBack = () => {
    if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate(`/alunos/${studentId}`);
  };

  const subtitle = name || (state.items[0] && state.items[0].studentName) || "";
  const { err } = state;

  return (
    <div className="ds-page evr-page">
      <Navbar activePage="students" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={goBack}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Prontuário</h1>
            {subtitle && <p className="ds-page-header__subtitle">{subtitle}</p>}
          </div>
        </header>

        {state.status === "loading" && <LoadingState message="Carregando o prontuário..." />}
        {state.status === "error" && (
          <ErrorState
            message={messageFor(err, {
              403: "Você não tem acesso a este paciente.",
              default: "Não foi possível carregar o prontuário.",
            })}
            onRetry={isRetryable(err) ? load : undefined}
          />
        )}
        {state.status === "ok" && state.items.length === 0 && (
          <EmptyState title="Nenhuma evolução registrada para este paciente." />
        )}
        {state.status === "ok" && state.items.length > 0 && (
          <>
            <ul className="evr-list">
              {state.items.map((s) => (
                <li key={s.id}>
                  <EvolutionSummaryCard summary={s} />
                </li>
              ))}
            </ul>
            {state.items.length === PAGE_LIMIT && (
              <p className="evr-note">Mostrando as 50 evoluções mais recentes.</p>
            )}
          </>
        )}
      </main>
    </div>
  );
}
