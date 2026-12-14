// Full page of the AI anamnese summary. Route: /alunos/:studentId/anamnese/sintese[?responseId=]
import React, { useCallback, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { formatDate } from "../../lib/dates";
import AnamneseSummaryPanel from "../../features/evolution/AnamneseSummaryPanel";

export default function AnamneseSummaryPage() {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const responseId = new URLSearchParams(location.search).get("responseId") || undefined;
  const [response, setResponse] = useState(null);

  const goBack = () => {
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate(`/alunos/${studentId}`, { state: { openTab: "anamnese" } });
  };

  const selectResponse = useCallback(
    (id) => {
      navigate(
        { search: `?responseId=${encodeURIComponent(id)}` },
        { replace: true }
      );
    },
    [navigate]
  );

  const subtitle = response
    ? `Respondida em ${formatDate(response.answeredAt)}${
        response.updatedAt ? ` · Editada em ${formatDate(response.updatedAt)}` : ""
      }`
    : null;

  return (
    <div className="ds-page">
      <Navbar activePage="students" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={goBack}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Síntese da anamnese</h1>
            {subtitle && <p className="ds-page-header__subtitle">{subtitle}</p>}
          </div>
        </header>
        <AnamneseSummaryPanel
          studentId={studentId}
          responseId={responseId}
          onResponseChange={setResponse}
          onSelectResponse={selectResponse}
        />
      </main>
    </div>
  );
}
