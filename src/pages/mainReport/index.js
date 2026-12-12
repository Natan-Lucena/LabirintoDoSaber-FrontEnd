// /MainReport — client-side "Análise de desempenho" PDF (kept next to the server-side /relatorios flow).
// F8 fixes (gap-e1-3 §2.8, gap-e5 §2 B-1):
// - calls go through src/api/client (src/api/reports.js);
// - patients: own + shared + archived (GET /student/?status=ALL), no educatorId filter;
// - snapshot: POST …/analysis/student/:id/snapshot with the period in the QUERY (was …/history + JSON body);
// - custom period sent as São Paulo start/end of day;
// - AI analysis shown on screen (markdown, "Gerar análise com IA"), not only inside the PDF;
// - no console logs / alerts with clinical data; PDF file name without the patient's name.
import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { pdf } from "@react-pdf/renderer";
import ReportPDF from "./ReportPDF";
import AnalysisMarkdown from "./AnalysisMarkdown";
import PageTurner from "../../components/ui/PageTurner/index.js";
import { useToast } from "../../components/ui/Toast";
import { ErrorState } from "../../components/ui/StateBlocks";
import { messageFor } from "../../api/client";
import {
  listStudents,
  getStudentAnalysis,
  createStudentSnapshot,
  getStudentAiAnalysis,
} from "../../api/reports";
import api from "../../api/client";
import { startOfDayISO, endOfDayISO, diffDaysDateOnly } from "../../lib/dates";
import { downloadBlob } from "../../lib/share";
import patientAvatar from "../../assets/images/icon_random.png";
import iconCalendario from "../../assets/images/icon-calendario.png";
import iconCheckbox from "../../assets/images/icon-checkbox.png";
import iconDocumento from "../../assets/images/icon-documento.png";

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

const AI_PRIVACY_NOTE =
  "A análise é gerada por IA com os dados do paciente. O texto fica só nesta tela: não é salvo no aparelho.";

function formatDate(isoStr) {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

/** { limit } | { startDate, endDate } | undefined (all sessions); null when the custom period is invalid. */
function buildFilter(periodId, from, to) {
  const period = PERIODS.find((p) => p.id === periodId);
  if (period && period.limit) return { limit: period.limit };
  if (periodId === "custom") {
    if (!from || !to || diffDaysDateOnly(from, to) < 0) return null;
    return { startDate: startOfDayISO(from), endDate: endOfDayISO(to) };
  }
  return undefined;
}

function MainReport() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const dropdownRef = useRef(null);
  const preSelectedStudentId = location.state && location.state.preSelectedStudentId;

  const [searchTerm, setSearchTerm] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [allStudents, setAllStudents] = useState([]);
  const [studentsStatus, setStudentsStatus] = useState("loading"); // loading | ready | error
  const [studentsError, setStudentsError] = useState("");
  const [studentsReload, setStudentsReload] = useState(0);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState("last3");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [analysisData, setAnalysisData] = useState(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [analysisReload, setAnalysisReload] = useState(0);
  const [includeMetrics, setIncludeMetrics] = useState(true);
  const [includeObservations, setIncludeObservations] = useState(true);
  const [includeAnamnese, setIncludeAnamnese] = useState(false);
  const [includeAiAnalysis, setIncludeAiAnalysis] = useState(false);
  const [exportingPDF, setExportingPDF] = useState(false);
  const [showNoSessionsModal, setShowNoSessionsModal] = useState(false);

  // AI analysis shown on screen (kept only in memory, tied to student + period + template).
  const [ai, setAi] = useState({ key: "", status: "idle", text: "", error: "" });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;

  const filter = useMemo(
    () => buildFilter(selectedPeriod, customStartDate, customEndDate),
    [selectedPeriod, customStartDate, customEndDate]
  );
  const customInvalid =
    selectedPeriod === "custom" && customStartDate && customEndDate && diffDaysDateOnly(customStartDate, customEndDate) < 0;

  const anamneseTemplateId = selectedStudent
    ? localStorage.getItem(`anamnese_template_${selectedStudent.id}`)
    : null;
  const aiTemplateId = includeAnamnese && anamneseTemplateId ? anamneseTemplateId : undefined;
  const aiKey = selectedStudent && filter !== null
    ? JSON.stringify([selectedStudent.id, filter || "all", aiTemplateId || ""])
    : "";

  // ---------------------------------------------------------------- patients
  useEffect(() => {
    let cancelled = false;
    setStudentsStatus("loading");
    listStudents({ status: "ALL" })
      .then((list) => {
        if (cancelled) return;
        const mapped = list
          .map((s) => ({
            id: s.id,
            name: s.name,
            age: s.age,
            photoUrl: s.photoUrl,
            access: s.access,
            ownerName: s.ownerName,
            status: s.status,
          }))
          .sort((a, b) => String(a.name).localeCompare(String(b.name), "pt-BR"));
        setAllStudents(mapped);
        setStudentsStatus("ready");
        if (preSelectedStudentId) {
          const pre = mapped.find((s) => String(s.id) === String(preSelectedStudentId));
          if (pre) setSelectedStudent(pre);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setStudentsError(messageFor(err, { default: "Não foi possível carregar os alunos." }));
        setStudentsStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [preSelectedStudentId, studentsReload]);

  // ---------------------------------------------------------------- preview
  useEffect(() => {
    if (!selectedStudent) return undefined;
    if (filter === null) return undefined; // custom period incomplete/invalid
    let cancelled = false;
    setLoadingAnalysis(true);
    setAnalysisError("");
    getStudentAnalysis(selectedStudent.id, filter)
      .then((data) => {
        if (cancelled) return;
        setAnalysisData(data);
        setCurrentPage(1);
      })
      .catch((err) => {
        if (cancelled) return;
        setAnalysisData(null);
        setAnalysisError(messageFor(err, { default: "Não foi possível carregar as sessões do período." }));
      })
      .finally(() => {
        if (!cancelled) setLoadingAnalysis(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStudent, filter, analysisReload]);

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
    String(s.name || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelectStudent = (student) => {
    if (selectedStudent && selectedStudent.id === student.id) {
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

  // ---------------------------------------------------------------- AI analysis on screen
  const runAiAnalysis = useCallback(async () => {
    if (!selectedStudent || filter === null) return null;
    const key = aiKey;
    setAi({ key, status: "loading", text: "", error: "" });
    try {
      const data = await getStudentAiAnalysis(selectedStudent.id, filter, { templateId: aiTemplateId });
      const text = (data && typeof data.analysis === "string" && data.analysis.trim()) || "";
      if (!text) {
        setAi({ key, status: "error", text: "", error: "A análise por IA voltou vazia. Tente novamente." });
        return null;
      }
      setAi({ key, status: "ready", text, error: "" });
      return text;
    } catch (err) {
      setAi({
        key,
        status: "error",
        text: "",
        error: messageFor(err, {
          AI_ANALYSIS_FAILED: "Não foi possível gerar a análise agora. Tente novamente em instantes.",
          default: "Não foi possível gerar a análise agora. Tente novamente em instantes.",
        }),
      });
      return null;
    }
  }, [selectedStudent, filter, aiKey, aiTemplateId]);

  const aiCurrent = ai.key === aiKey ? ai : { status: "idle", text: "", error: "" };

  // ---------------------------------------------------------------- export
  const handleExportPDF = async () => {
    if (!selectedStudent || filter === null) return;
    setExportingPDF(true);

    try {
      let currentData;
      try {
        currentData = await getStudentAnalysis(selectedStudent.id, filter);
        setAnalysisData(currentData);
      } catch (err) {
        toast.error(messageFor(err, { default: "Não foi possível buscar as sessões do aluno." }));
        return;
      }

      const sessionsList = (currentData && currentData.sessions) || [];
      if (sessionsList.length === 0) {
        setShowNoSessionsModal(true);
        return;
      }

      // Snapshot: correct route, period in the query string, no body (gap-e1-3 §0.9).
      let snapshotSaved = false;
      try {
        await createStudentSnapshot(selectedStudent.id, filter);
        snapshotSaved = true;
      } catch (err) {
        snapshotSaved = false;
      }

      let anamneseData = null;
      if (includeAnamnese && anamneseTemplateId) {
        try {
          const [templateRes, responsesRes] = await Promise.all([
            api.get(`/anamnese/templates/${encodeURIComponent(anamneseTemplateId)}`),
            api.get(`/anamnese/responses/student/${encodeURIComponent(selectedStudent.id)}`),
          ]);
          const responses = Array.isArray(responsesRes.data) ? responsesRes.data : [];
          const response = responses.find((r) => r.templateId === anamneseTemplateId) || null;
          anamneseData = { template: templateRes.data, response };
        } catch (err) {
          toast.warning("Não foi possível carregar a anamnese. O PDF será exportado sem essa seção.");
        }
      }

      let aiAnalysis = null;
      if (includeAiAnalysis) {
        aiAnalysis = aiCurrent.status === "ready" ? aiCurrent.text : await runAiAnalysis();
        if (!aiAnalysis) {
          toast.warning("Não foi possível gerar a análise por IA. O PDF será exportado sem essa seção.");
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
        // Never put the patient's name in a file name (src/lib/share.js).
        downloadBlob(blob, "relatorio-desempenho.pdf");
        toast.success(snapshotSaved ? "PDF exportado. Snapshot salvo." : "PDF exportado.");
      } catch (err) {
        toast.error("Não foi possível gerar o PDF.");
      }
    } finally {
      setExportingPDF(false);
    }
  };

  const sessions = (analysisData && analysisData.sessions) || [];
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

  const goToSession = (sessionId) => navigate("/ReportSession", { state: { sessionId } });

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

  const studentMeta = (s) => {
    const parts = [];
    if (s.age !== undefined && s.age !== null && s.age !== "") parts.push(`${s.age} anos`);
    if (s.access === "SHARED") parts.push(s.ownerName ? `Compartilhado por ${s.ownerName}` : "Compartilhado");
    if (s.status === "ARCHIVED") parts.push("Arquivado");
    return parts.join(" • ");
  };

  const busy = exportingPDF || loadingAnalysis;

  return (
    <div className="ds-page report-page">
      <Navbar activePage="reports" />

      <main className="ds-container report-main">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Gerar Relatório</h1>
            <p className="ds-page-header__subtitle">
              Análise de desempenho: PDF com as sessões do aluno no período.
            </p>
          </div>
          <div className="ds-page-header__actions">
            <Link to="/relatorios/novo" className="ds-btn ds-btn--secondary">
              Relatório para família ou escola
            </Link>
          </div>
        </header>

        <p className="report-hint">
          Para um documento à família, à escola ou a outro profissional, com evoluções, planos e avaliações,
          use <Link className="ds-link" to="/relatorios/novo">Novo relatório</Link>. Os já gerados ficam no{" "}
          <Link className="ds-link" to="/relatorios/historico">histórico de relatórios</Link>.
        </p>

        <div className="ds-stack report-stack">
          <div className="report-top-row">
            <div className="ds-card report-card report-card--search" ref={dropdownRef}>
              <div className="report-step-header">
                <span className="report-step-icon" aria-hidden="true">👤</span>
                <h2 className="report-step-title">1. Buscar Aluno</h2>
              </div>

              {studentsStatus === "error" ? (
                <ErrorState
                  message={studentsError}
                  onRetry={() => setStudentsReload((n) => n + 1)}
                />
              ) : (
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
                      placeholder={
                        studentsStatus === "loading"
                          ? "Carregando alunos..."
                          : selectedStudent
                            ? selectedStudent.name
                            : "Digite o nome do aluno..."
                      }
                      role="combobox"
                      aria-autocomplete="list"
                      aria-label="Buscar aluno"
                      aria-expanded={dropdownOpen && filteredStudents.length > 0}
                      aria-controls="report-student-list"
                      className="ds-input ds-input--lg report-search__input"
                    />
                    <span className="report-search__chevron" aria-hidden="true">&#9662;</span>
                  </div>

                  {dropdownOpen && filteredStudents.length > 0 && (
                    <ul className="report-dropdown" id="report-student-list" role="listbox" aria-label="Alunos">
                      {filteredStudents.map((s) => (
                        <li
                          key={s.id}
                          className="report-dropdown__item"
                          role="option"
                          aria-selected={!!selectedStudent && selectedStudent.id === s.id}
                          onMouseDown={() => handleSelectStudent(s)}
                        >
                          <img
                            src={s.photoUrl || patientAvatar}
                            alt=""
                            className="report-dropdown__avatar"
                            onError={(e) => { e.currentTarget.src = patientAvatar; }}
                          />
                          <span className="report-dropdown__text">
                            <span className="report-dropdown__name">{s.name}</span>
                            {(s.access === "SHARED" || s.status === "ARCHIVED") && (
                              <span className="report-dropdown__meta">{studentMeta(s)}</span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {dropdownOpen && studentsStatus === "ready" && filteredStudents.length === 0 && (
                    <p className="report-muted-text">Nenhum aluno encontrado.</p>
                  )}
                </div>
              )}

              {selectedStudent && (
                <div className="report-selected">
                  <img
                    src={selectedStudent.photoUrl || patientAvatar}
                    alt=""
                    className="report-selected__avatar"
                    onError={(e) => { e.currentTarget.src = patientAvatar; }}
                  />
                  <div className="report-selected__info">
                    <p className="report-selected__name">{selectedStudent.name}</p>
                    <p className="report-selected__meta">
                      {studentMeta(selectedStudent)}
                      {analysisData && ` • ${sessionCount} ${sessionCount === 1 ? "sessão registrada" : "sessões registradas"}`}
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
                <>
                  <div className="report-date-range">
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      aria-label="Data inicial"
                      aria-invalid={customInvalid ? "true" : undefined}
                      className="ds-input report-date-input"
                    />
                    <span className="report-date-sep">até</span>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      aria-label="Data final"
                      aria-invalid={customInvalid ? "true" : undefined}
                      className="ds-input report-date-input"
                    />
                  </div>
                  {customInvalid && (
                    <p className="ds-field__error" role="alert">A data inicial deve ser anterior à final.</p>
                  )}
                </>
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
                  <p className="report-muted-text" role="status">Carregando sessões...</p>
                ) : analysisError ? (
                  <ErrorState message={analysisError} onRetry={() => setAnalysisReload((n) => n + 1)} />
                ) : filter === null ? (
                  <p className="report-muted-text">Escolha as datas do período.</p>
                ) : sessions.length === 0 ? (
                  <p className="report-muted-text">Nenhuma sessão encontrada para o período selecionado.</p>
                ) : (
                  <>
                    <ul className="report-sessions">
                      {currentSessionsPreview.map((session) => {
                        const total = (session.answers && session.answers.length) || 0;
                        const correct = (session.answers || []).filter((a) => a.isCorrect).length;
                        const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
                        return (
                          <li key={session.id}>
                            <button
                              type="button"
                              className="report-session"
                              onClick={() => goToSession(session.id)}
                            >
                              <span className="report-session__info">
                                <span className="report-session__name">{session.name || "Sessão"}</span>
                                <span className="report-session__date">{formatDate(session.startedAt)}</span>
                              </span>
                              <span className="report-session__score">
                                <span className="report-session__fraction">{correct}/{total}</span>
                                <span className="report-session__pct">{accuracy}% acerto</span>
                              </span>
                            </button>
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

              <section className="ds-card report-section report-ai" aria-labelledby="report-ai-title">
                <div className="report-section__header">
                  <h2 id="report-ai-title" className="report-step-title">Análise com IA</h2>
                  {aiCurrent.status === "ready" && (
                    <button
                      type="button"
                      className="ds-btn ds-btn--ghost ds-btn--sm"
                      onClick={runAiAnalysis}
                      disabled={busy}
                    >
                      Gerar de novo
                    </button>
                  )}
                </div>
                <p className="report-ai__note">{AI_PRIVACY_NOTE}</p>

                {aiCurrent.status === "loading" && (
                  <p className="report-muted-text" role="status" aria-live="polite">
                    Gerando análise com IA (pode levar até 90 segundos)...
                  </p>
                )}
                {aiCurrent.status === "error" && (
                  <ErrorState message={aiCurrent.error} onRetry={runAiAnalysis} retryLabel="Tentar novamente" />
                )}
                {aiCurrent.status === "ready" && (
                  <div className="report-ai__body">
                    <AnalysisMarkdown text={aiCurrent.text} />
                  </div>
                )}
                {aiCurrent.status === "idle" && (
                  <button
                    type="button"
                    className="ds-btn ds-btn--secondary report-ai__btn"
                    onClick={runAiAnalysis}
                    disabled={busy || filter === null}
                  >
                    Gerar análise com IA
                  </button>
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
                  disabled={busy || filter === null || aiCurrent.status === "loading"}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span className="report-export-btn__text">
                    <span className="report-export-btn__main">
                      {exportingPDF
                        ? includeAiAnalysis && aiCurrent.status !== "ready"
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
