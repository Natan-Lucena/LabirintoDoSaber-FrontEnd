import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import SessionFlowHeader from "../session/SessionFlowHeader";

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

  const [sessionName, setSessionName] = useState("");
  // Vamos chamar de studentId para alinhar com a API, mesmo que venha como patientId
  const [studentId, setStudentId] = useState(null);

  useEffect(() => {
    if (location.state) {
      const id = location.state.studentId || location.state.patientId;
      console.log("State recebido na SessionTitlePage:", location.state);

      if (id) {
        setStudentId(id);
        console.log("Fluxo - ID do Aluno recebido:", id);
      } else {
        console.warn("Nenhum ID de aluno encontrado.");
      }
    }
  }, [location]);

  const handleNext = () => {
    // Validação do nome
    if (sessionName.trim() === "") {
      alert("Por favor, dê um nome à sessão.");
      return;
    }

    // Validação do ID
    if (!studentId) {
      alert(
        "Erro: Aluno não identificado. Volte e selecione o aluno novamente."
      );
      return;
    }

    console.log(`Avançando para Tipo de Sessão.`);
    console.log(`Dados: StudentID: ${studentId}, Nome: ${sessionName}`);

    // PASSANDO OS DADOS PARA A PRÓXIMA TELA (/sessionType)
    // A tela SessionType deve receber isso e repassar para SessionNotebookPage/Group/Activity
    navigate("/sessionType", {
      state: {
        studentId: studentId,
        sessionName: sessionName,
      },
    });
  };

  const handleBack = () => {
    navigate("/session"); // Volta para a seleção de alunos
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

        <div className="sflow-body">
          <div className="ds-card stitle-card">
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
                  onChange={(e) => setSessionName(e.target.value)}
                  aria-required="true"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="ds-action-bar sflow-action-bar">
          <button
            type="button"
            className="ds-btn ds-btn--primary ds-btn--lg"
            onClick={handleNext}
          >
            Próximo
          </button>
        </div>
      </main>
    </div>
  );
}

export default SessionTitlePage;
