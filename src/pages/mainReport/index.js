import React, { useState, useEffect, useRef } from "react";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { pdf } from "@react-pdf/renderer";
import ReportPDF from "./ReportPDF";
import PageTurner from "../../components/ui/PageTurner/index.js"; 
import patientAvatar from "../../assets/images/icon_random.png";
import iconCalendario from "../../assets/images/icon-calendario.png";
import iconCheckbox from "../../assets/images/icon-checkbox.png";
import iconDocumento from "../../assets/images/icon-documento.png";

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

const PERIODS = [
  { id: "last3", label: "Últimas 3 sessões", limit: 3 },
  { id: "last6", label: "Últimas 6 sessões", limit: 6 },
  { id: "all", label: "Todas as sessões", limit: null },
  { id: "custom", label: "Período Personalizado", limit: null },
];

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function formatDate(isoStr) {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

function MainReport() {
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [allStudents, setAllStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState("last3");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [analysisData, setAnalysisData] = useState(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [includeMetrics, setIncludeMetrics] = useState(true);
  const [includeObservations, setIncludeObservations] = useState(true);
  const [includeAnamnese, setIncludeAnamnese] = useState(false);
  const [includeAiAnalysis, setIncludeAiAnalysis] = useState(false);
  const [exportingPDF, setExportingPDF] = useState(false);
  const [showNoSessionsModal, setShowNoSessionsModal] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const educatorId = localStorage.getItem("userId");
        const token = localStorage.getItem("authToken");
        if (!educatorId || !token) {
          navigate("/");
          return;
        }

        const res = await axios.get(`${API_BASE_URL}/student/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const all = Array.isArray(res.data) ? res.data : (res.data?.students ?? []);
        const mine = all
          .filter((s) => String(s.educatorId) === String(educatorId))
          .map((s) => ({
            id: s.id,
            name: s.name,
            age: s.age,
            photoUrl: s.photoUrl,
          }));
        setAllStudents(mine);

        const preId = location.state?.preSelectedStudentId;
        if (preId) {
          const preSelected = mine.find((s) => String(s.id) === String(preId));
          if (preSelected) setSelectedStudent(preSelected);
        }
      } catch (err) {
        console.error("Erro ao buscar alunos:", err);
      }
    };
    fetchStudents();
  }, [navigate, location.state?.preSelectedStudentId]);

  useEffect(() => {
    if (!selectedStudent) return;
    if (selectedPeriod === "custom" && (!customStartDate || !customEndDate)) return;

    const fetchPreview = async () => {
      setLoadingAnalysis(true);
      try {
        const token = localStorage.getItem("authToken");
        const params = {};
        const period = PERIODS.find((p) => p.id === selectedPeriod);
        if (period?.limit) {
          params.limit = period.limit;
        } else if (selectedPeriod === "custom") {
          params.startDate = new Date(customStartDate).toISOString();
          params.endDate = new Date(customEndDate + "T23:59:59").toISOString();
        }
        const res = await axios.get(
          `${API_BASE_URL}/task-notebook-session/analysis/student/${selectedStudent.id}`,
          { headers: { Authorization: `Bearer ${token}` }, params },
        );
        setAnalysisData(res.data);
        setCurrentPage(1); 
      } catch (err) {
        console.error("Erro ao buscar preview:", err);
      } finally {
        setLoadingAnalysis(false);
      }
    };

    fetchPreview();
  }, [selectedStudent, selectedPeriod, customStartDate, customEndDate]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredStudents = allStudents.filter((s) =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handleSelectStudent = (student) => {
    if (selectedStudent?.id === student.id) {
      setDropdownOpen(false);
      return;
    }
    setSelectedStudent(student);
    setSearchTerm("");
    setDropdownOpen(false);
    setAnalysisData(null);
  };

  const handlePeriodChange = (periodId) => {
    setSelectedPeriod(periodId);
    setAnalysisData(null);
  };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchTerm(val);
    setDropdownOpen(true);
    if (selectedStudent && val !== selectedStudent.name) {
      setSelectedStudent(null);
      setAnalysisData(null);
    }
  };

  const handleExportPDF = async () => {
    if (!selectedStudent) return;
    if (selectedPeriod === "custom" && (!customStartDate || !customEndDate)) return;

    setExportingPDF(true);
    setLoadingAnalysis(true);

    try {
      const token = localStorage.getItem("authToken");
      const headers = { Authorization: `Bearer ${token}` };
      
      const filterData = {};
      const period = PERIODS.find((p) => p.id === selectedPeriod);
      if (period?.limit) {
        filterData.limit = period.limit;
      } else if (selectedPeriod === "custom") {
        filterData.startDate = new Date(customStartDate).toISOString();
        filterData.endDate = new Date(customEndDate + "T23:59:59").toISOString();
      }

      let currentData;
      try {
        const analysisRes = await axios.get(
          `${API_BASE_URL}/task-notebook-session/analysis/student/${selectedStudent.id}`,
          { headers, params: filterData },
        );
        currentData = analysisRes.data;
        setAnalysisData(currentData);
      } catch (err) {
        console.error("Erro no GET analysis:", err);
        alert("Erro ao buscar a análise de sessões do aluno no servidor.");
        setExportingPDF(false);
        setLoadingAnalysis(false);
        return;
      }

      const sessionsList = currentData.sessions ?? [];
      if (sessionsList.length === 0) {
        setShowNoSessionsModal(true);
        setExportingPDF(false);
        setLoadingAnalysis(false);
        return;
      }

      try {
        await axios.post(
          `${API_BASE_URL}/task-notebook-session/analysis/student/${selectedStudent.id}/history`,
          filterData,
          { headers },
        );
      } catch (err) {
        console.error("Erro no POST persistência do snapshot:", err);
        console.warn("Dica: Se retornar 404, verifique o nome exato do endpoint de criação de histórico/snapshots no back-end.");
      }

      const anamneseTemplateId = localStorage.getItem(`anamnese_template_${selectedStudent.id}`);

      let anamneseData = null;
      if (includeAnamnese) {
        try {
          const templateId = anamneseTemplateId;
          if (templateId) {
            const [templateRes, responsesRes] = await Promise.all([
              axios.get(`${API_BASE_URL}/anamnese/templates/${templateId}`, { headers }),
              axios.get(`${API_BASE_URL}/anamnese/responses/student/${selectedStudent.id}`, { headers }),
            ]);
            const responses = Array.isArray(responsesRes.data) ? responsesRes.data : [];
            const response = responses.find((r) => r.templateId === templateId) || null;
            anamneseData = { template: templateRes.data, response };
          }
        } catch (err) {
          console.error("Erro ao buscar dados de anamnese:", err);
        }
      }

      let aiAnalysis = null;
      if (includeAiAnalysis) {
        try {
          // Mesmos filtros de período do relatório; templateId inclui a anamnese na análise
          const aiParams = { ...filterData };
          if (includeAnamnese && anamneseTemplateId) {
            aiParams.templateId = anamneseTemplateId;
          }
          const aiRes = await axios.get(
            `${API_BASE_URL}/task-notebook-session/analysis/student/${selectedStudent.id}/ai`,
            { headers, params: aiParams },
          );
          // Contrato: { analysis: "<markdown>" }. Fallbacks defensivos para
          // corpo em texto puro ou variações de nome de campo.
          const aiBody = aiRes.data;
          aiAnalysis =
            (typeof aiBody === "string" && aiBody.trim()) ||
            aiBody?.analysis ||
            aiBody?.report ||
            aiBody?.result ||
            null;
          if (!aiAnalysis) {
            console.warn(
              "Resposta de /ai sem o campo 'analysis'. Shape recebido:",
              aiBody,
            );
            alert("A análise por IA retornou vazia. O PDF será exportado sem essa seção.");
          }
        } catch (err) {
          console.error("Erro ao gerar análise por IA:", err);
          alert("Não foi possível gerar a análise por IA. O PDF será exportado sem essa seção.");
        }
      }

      try {
        const blob = await pdf(
          <ReportPDF
            student={selectedStudent}
            analysisData={currentData}
            sessions={sessionsList}
            includeMetrics={includeMetrics}
            includeObservations={includeObservations}
            includeAnamnese={includeAnamnese}
            anamneseData={anamneseData}
            includeAiAnalysis={includeAiAnalysis}
            aiAnalysis={aiAnalysis}
          />
        ).toBlob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `relatorio-${selectedStudent.name}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error("Erro interno do componente ReportPDF:", err);
        alert("Erro crítico: Os dados foram processados, mas a estrutura do documento ReportPDF impediu a renderização.");
      }

    } catch (globalErr) {
      console.error("Erro inesperado no fluxo de exportação:", globalErr);
    } finally {
      setExportingPDF(false);
      setLoadingAnalysis(false);
    }
  };

  const sessions = analysisData?.sessions ?? [];
  const sessionCount = sessions.length;

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentSessionsPreview = sessions.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(sessions.length / itemsPerPage);

  const changePage = (pageNumber) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
    }
  };

  const goToSession = (sessionId) =>
    navigate("/ReportSession", { state: { sessionId } });

  const checkboxOptions = [
    {
      id: "cb-metrics",
      checked: includeMetrics,
      set: setIncludeMetrics,
      title: "Métricas de Desempenho",
      description: "Inclui gráficos de progresso, taxa de acertos e estatísticas gerais",
    },
    {
      id: "cb-observations",
      checked: includeObservations,
      set: setIncludeObservations,
      title: "Observações Qualitativas",
      description: "Anotações e observações registradas durante as sessões",
    },
    {
      id: "cb-anamnese",
      checked: includeAnamnese,
      set: setIncludeAnamnese,
      title: "Dados da Anamnese",
      description: "Informações gerais, histórico médico e desenvolvimento do aluno",
    },
    {
      id: "cb-ai-analysis",
      checked: includeAiAnalysis,
      set: setIncludeAiAnalysis,
      title: "Análise por IA",
      description: `Análise psicopedagógica completa gerada por IA a partir do desempenho do aluno${
        includeAnamnese ? " e da anamnese" : ""
      } (a geração pode levar alguns segundos)`,
    },
  ];

  return (
    <div className="ds-page report-page">
      <Navbar activePage="reports" />

      <main className="ds-container report-main">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Gerar Relatório</h1>
          </div>
        </header>

        <div className="ds-stack report-stack">
          <div className="report-top-row">
            <div className="ds-card report-card report-card--search" ref={dropdownRef}>
              <div className="report-step-header">
                <span className="report-step-icon" aria-hidden="true">👤</span>
                <h2 className="report-step-title">1. Buscar Aluno</h2>
              </div>

              <div className="report-search">
                <div
                  className="report-search__row"
                  onClick={() => {
                    if (!dropdownOpen) setDropdownOpen(true);
                  }}
                >
                  <svg className="report-search__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={handleSearchChange}
                    onFocus={() => setDropdownOpen(true)}
                    placeholder={selectedStudent ? selectedStudent.name : "Digite o nome do aluno..."}
                    aria-label="Buscar aluno"
                    className="ds-input ds-input--lg report-search__input"
                  />
                  <span className="report-search__chevron" aria-hidden="true">&#9662;</span>
                </div>

                {dropdownOpen && filteredStudents.length > 0 && (
                  <ul className="report-dropdown">
                    {filteredStudents.map((s) => (
                      <li
                        key={s.id}
                        className="report-dropdown__item"
                        onMouseDown={() => handleSelectStudent(s)}
                      >
                        <img
                          src={s.photoUrl || patientAvatar}
                          alt=""
                          className="report-dropdown__avatar"
                          onError={(e) => { e.currentTarget.src = patientAvatar; }}
                        />
                        <span className="report-dropdown__name">{s.name}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {selectedStudent && (
                <div className="report-selected">
                  <img
                    src={selectedStudent.photoUrl || patientAvatar}
                    alt={selectedStudent.name}
                    className="report-selected__avatar"
                    onError={(e) => { e.currentTarget.src = patientAvatar; }}
                  />
                  <div className="report-selected__info">
                    <p className="report-selected__name">{selectedStudent.name}</p>
                    <p className="report-selected__meta">
                      {selectedStudent.age} anos
                      {analysisData && ` • ${sessionCount} sessões registradas`}
                    </p>
                  </div>
                  <span className="report-selected__check" aria-hidden="true">&#10003;</span>
                </div>
              )}
            </div>

            <div className="ds-card report-card report-card--period">
              <div className="report-step-header">
                <span className="report-step-icon" aria-hidden="true">
                  <img src={iconCalendario} alt="" className="report-step-icon__img" />
                </span>
                <h2 className="report-step-title">2. Período</h2>
              </div>

              <div className="ds-row report-period-options">
                {PERIODS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`ds-chip${selectedPeriod === p.id ? " is-active" : ""}`}
                    aria-pressed={selectedPeriod === p.id}
                    onClick={() => handlePeriodChange(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {selectedPeriod === "custom" && (
                <div className="report-date-range">
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    aria-label="Data inicial"
                    className="ds-input report-date-input"
                  />
                  <span className="report-date-sep">até</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    aria-label="Data final"
                    className="ds-input report-date-input"
                  />
                </div>
              )}
            </div>
          </div>

          {!selectedStudent && (
            <div className="ds-empty">
              <h3 className="ds-empty__title">Busque um aluno para começar</h3>
              <p className="ds-empty__text">Use o campo de busca acima para encontrar o aluno</p>
            </div>
          )}

          {selectedStudent && (
            <>
              <section className="ds-card report-section">
                <div className="report-section__header">
                  <div className="report-step-header report-step-header--flush">
                    <span className="report-step-icon" aria-hidden="true">
                      <img src={iconDocumento} alt="" className="report-step-icon__img" />
                    </span>
                    <h2 className="report-step-title">Prévia das Sessões Incluídas</h2>
                  </div>
                  <span className="ds-badge">
                    {sessionCount} {sessionCount === 1 ? "sessão" : "sessões"}
                  </span>
                </div>

                {loadingAnalysis ? (
                  <p className="report-muted-text">Carregando sessões...</p>
                ) : sessions.length === 0 ? (
                  <p className="report-muted-text">Nenhuma sessão encontrada para o período selecionado.</p>
                ) : (
                  <>
                    <ul className="report-sessions">
                      {currentSessionsPreview.map((session) => {
                        const total = session.answers?.length ?? 0;
                        const correct = session.answers?.filter((a) => a.isCorrect).length ?? 0;
                        const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
                        return (
                          <li
                            key={session.id}
                            className="report-session"
                            role="button"
                            tabIndex={0}
                            onClick={() => goToSession(session.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                goToSession(session.id);
                              }
                            }}
                          >
                            <div className="report-session__info">
                              <p className="report-session__name">{session.name}</p>
                              <p className="report-session__date">{formatDate(session.startedAt)}</p>
                            </div>
                            <div className="report-session__score">
                              <p className="report-session__fraction">{correct}/{total}</p>
                              <p className="report-session__pct">{accuracy}% acerto</p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    <PageTurner
                      currentPage={currentPage}
                      totalPages={totalPages}
                      onPageChange={changePage}
                    />
                  </>
                )}
              </section>

              <section className="ds-card report-section">
                <div className="report-step-header">
                  <span className="report-step-icon" aria-hidden="true">
                    <img src={iconCheckbox} alt="" className="report-step-icon__img" />
                  </span>
                  <h2 className="report-step-title">3. Conteúdo do Relatório</h2>
                </div>

                <ul className="report-options">
                  {checkboxOptions.map((opt) => (
                    <li key={opt.id} className="report-option">
                      <input
                        type="checkbox"
                        id={opt.id}
                        checked={opt.checked}
                        onChange={(e) => opt.set(e.target.checked)}
                        className="report-checkbox"
                      />
                      <label htmlFor={opt.id} className="report-option__text">
                        <span className="report-option__title">{opt.title}</span>
                        <span className="report-option__desc">{opt.description}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>

              <div className="ds-action-bar report-export-bar">
                <button
                  type="button"
                  className="ds-btn ds-btn--primary ds-btn--lg report-export-btn"
                  onClick={handleExportPDF}
                  disabled={exportingPDF || loadingAnalysis}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span className="report-export-btn__text">
                    <span className="report-export-btn__main">
                      {exportingPDF
                        ? includeAiAnalysis
                          ? "Gerando análise por IA..."
                          : "Gerando PDF..."
                        : "Exportar Relatório em PDF"}
                    </span>
                    <span className="report-export-btn__sub">Relatório de {selectedStudent.name}</span>
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </main>

      {showNoSessionsModal && (
        <div className="ds-modal-overlay" onClick={() => setShowNoSessionsModal(false)}>
          <div
            className="ds-modal ds-modal--sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-nosessions-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ds-modal__header">
              <h2 id="report-nosessions-title" className="ds-modal__title">Nenhuma sessão encontrada</h2>
              <button
                type="button"
                className="ds-modal__close"
                aria-label="Fechar"
                onClick={() => setShowNoSessionsModal(false)}
              >
                ×
              </button>
            </div>
            <div className="ds-modal__body report-modal-body">
              <div className="report-modal-icon" aria-hidden="true">📋</div>
              <p className="report-modal-text">
                Este aluno não possui sessões registradas para o período selecionado. Escolha um período diferente ou aguarde a realização de sessões.
              </p>
            </div>
            <div className="ds-modal__footer">
              <button
                type="button"
                className="ds-btn ds-btn--primary"
                onClick={() => setShowNoSessionsModal(false)}
              >
                Ok
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MainReport;
