import React, { useEffect } from "react";
import "./style.css";
import iconCaderno from "../../assets/images/iconDoublecard.png";
import iconCard from "../../assets/images/caderneta.png";
import iconActivity from "../../assets/images/iconActivitie.png";
import { useNavigate, useLocation } from "react-router-dom"; // Importe useLocation
import Navbar from "../../components/ui/NavBar/index.js";
import SessionFlowHeader from "../session/SessionFlowHeader";
// Linha de opção navegável (botão único, sem botões aninhados)
const OptionRow = ({ label, iconSrc, onClick }) => (
  <li>
    <button type="button" className="sflow-option" onClick={onClick}>
      <span className="sflow-option__media">
        <img src={iconSrc} alt="" />
      </span>
      <span className="sflow-option__body">
        <span className="sflow-option__title">{label}</span>
      </span>
      <svg
        className="sflow-option__chevron"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="9 18 15 12 9 6" />
      </svg>
    </button>
  </li>
);

function SessionTypePage() {
  const navigate = useNavigate();
  const location = useLocation();

  // RECUPERANDO OS DADOS DO FLUXO (Vindos de SessionTitlePage)
  const { studentId, sessionName } = location.state || {};

  useEffect(() => {
    console.log("State recebido na SessionTypePage:", location.state);
    console.log("SessionType - Dados recebidos:", { studentId, sessionName });

    // Segurança: Se perdeu os dados, avisa (ou redireciona)
    if (!studentId || !sessionName) {
      console.warn("Atenção: studentId ou sessionName estão faltando!");
    }
  }, [location.state, studentId, sessionName]);

  // Funções de navegação AGORA REPASSAM OS DADOS
  const handleSelectNotebooks = () => {
    console.log("Indo para Cadernos com:", { studentId, sessionName });
    navigate("/sessionNotebook", {
      state: { studentId, sessionName },
    });
  };

  const handleSelectGroups = () => {
    console.log("Indo para Grupos com:", { studentId, sessionName });
    navigate("/sessionGroup", {
      state: { studentId, sessionName },
    });
  };

  const handleSelectActivities = () => {
    console.log("Indo para Atividades Individuais com:", {
      studentId,
      sessionName,
    });
    navigate("/sessionActivities", {
      state: { studentId, sessionName },
    });
  };

  const handleBack = () => {
    // Ao voltar, devolvemos os dados para não perder o preenchimento se possível,
    // ou apenas voltamos normal.
    navigate("/sessionTitle", { state: { patientId: studentId } });
  };

  return (
    <div className="ds-page sflow-page stype-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow sflow-main">
        <SessionFlowHeader
          step={3}
          title="Sessão de atendimento"
          back={{ onClick: handleBack }}
        />

        <div className="sflow-body">
          <h2 className="sflow-section-title">Como gostaria de começar?</h2>
          <ul className="sflow-list">
            <OptionRow
              label="Selecionar Cadernos"
              iconSrc={iconCard}
              onClick={handleSelectNotebooks}
            />
            <OptionRow
              label="Selecionar Grupo de Atividades"
              iconSrc={iconCaderno}
              onClick={handleSelectGroups}
            />
            <OptionRow
              label="Selecionar Atividades"
              iconSrc={iconActivity}
              onClick={handleSelectActivities}
            />
          </ul>
        </div>
      </main>
    </div>
  );
}

export default SessionTypePage;
