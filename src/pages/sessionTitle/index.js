import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import Avatar from "../../components/ui/Avatar";
import { listStudents } from "../../api/sessions";
import SessionFlowHeader from "../session/SessionFlowHeader";
import LastSuggestionCard from "../../features/evolution/LastSuggestionCard";
import {
  SESSION_NAME_ERROR,
  SESSION_NAME_MAX,
  flowStateOut,
  isValidSessionName,
  readFlowState,
} from "../session/flowState";

// SVG da caneta (PenIcon) - decorativo
const PenIcon = () => (
  <svg
    className="stitle-input-icon"
    width="20"
    height="20"
    viewBox="0 0 34 26"
    fill="none"
    stroke="currentColor"
    aria-hidden="true"
  >
    <path d="M5.12634 17C5.04271 17.6571 5 18.325 5 19V21M5.12634 17C6.03384 9.86861 11.7594 4 20 4L19 8H16L17 10L15 12H11L13 14L12 16H8L5.12634 17Z" />
  </svg>
);

function SessionTitlePage() {
  const navigate = useNavigate();
  const location = useLocation();

  const flow = useMemo(() => readFlowState(location.state), [location.state]);
  const [sessionName, setSessionName] = useState(flow.sessionName);
  const [showError, setShowError] = useState(false);
  const [lookedUp, setLookedUp] = useState(null);

  // No student: back to step 1.
  useEffect(() => {
    if (!flow.studentId) navigate("/Session", { replace: true });
  }, [flow.studentId, navigate]);

  // Only the id is known (e.g. coming from a link): look the name up, ignoring failures.
  useEffect(() => {
    if (!flow.studentId || flow.student) return undefined;
    let cancelled = false;
    listStudents()
      .then((list) => {
        const found = list.find((s) => s.id === flow.studentId);
        if (!cancelled && found) setLookedUp(found);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [flow.studentId, flow.student]);

  if (!flow.studentId) return null;

  const student = flow.student || lookedUp;
  const invalid = showError && !isValidSessionName(sessionName);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isValidSessionName(sessionName)) {
      setShowError(true);
      return;
    }
    navigate("/SessionType", {
      state: flowStateOut({ ...flow, student, sessionName: sessionName.trim() }),
    });
  };

  const handleBack = () => {
    navigate("/Session", {
      state: { ...flowStateOut({ ...flow, student, sessionName }), stay: true },
    });
  };

  return (
    <div className="ds-page sflow-page stitle-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow sflow-main">
        <SessionFlowHeader
          step={2}
          title="Sessão de atendimento"
          back={{ onClick: handleBack }}
        />

        <LastSuggestionCard studentId={flow.studentId} />

        <form className="sflow-form" onSubmit={handleSubmit} noValidate>
          <div className="sflow-body">
            <div className="ds-card stitle-card">
              {student && (
                <div className="sflow-student">
                  <Avatar src={student.photoUrl} name={student.name} size={40} />
                  <span className="sflow-student__name">{student.name}</span>
                </div>
              )}
              {flow.appointmentId && (
                <div className="stitle-appointment">
                  <span className="ds-badge">Sessão do atendimento</span>
                  <p className="sflow-note">
                    Ao encerrar a sessão, o atendimento será marcado como concluído.
                  </p>
                </div>
              )}
              <div className="ds-field">
                <label className="ds-label" htmlFor="stitle-name">
                  Dê um nome à sessão{" "}
                  <span className="stitle-required" aria-hidden="true">
                    *
                  </span>
                </label>
                <div className="stitle-input-wrap">
                  <PenIcon />
                  <input
                    id="stitle-name"
                    className="ds-input ds-input--lg stitle-input"
                    type="text"
                    placeholder="Preencha aqui..."
                    value={sessionName}
                    maxLength={SESSION_NAME_MAX}
                    onChange={(e) => setSessionName(e.target.value)}
                    aria-required="true"
                    aria-invalid={invalid ? "true" : undefined}
                    aria-describedby={invalid ? "stitle-name-error" : undefined}
                    autoComplete="off"
                  />
                </div>
                {invalid && (
                  <p className="ds-field__error" id="stitle-name-error" role="alert">
                    {SESSION_NAME_ERROR}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="ds-action-bar sflow-action-bar">
            <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg">
              Próximo
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

export default SessionTitlePage;
