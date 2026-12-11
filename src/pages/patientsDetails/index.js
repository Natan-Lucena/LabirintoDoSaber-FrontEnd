import React, { useState, useEffect, useRef } from "react";
import "./style.css";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import axios from "axios";
import { pdf } from "@react-pdf/renderer";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner/index.js";
import ReportPDF from "../mainReport/ReportPDF.js";
import iconRandom from "../../assets/images/icon_random.png";
import editIcon from "../../assets/images/editar-perfil-icon.png";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import calendarIcon from "../../assets/images/blue-schedule-icon.png";
import docIcon from "../../assets/images/relatorio-icon.png";
import attachmentIcon from "../../assets/images/icon-documento.png";
import uploadIcon from "../../assets/images/iconUpload.png";

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

const TAB_LABELS = {
  progresso: "Progresso",
  sessoes: "Sessões",
  documentos: "Documentos",
  anamnese: "Anamnese",
};

const CATEGORY_LABELS = {
  Reading: "Leitura",
  Writing: "Escrita",
  Vocabulary: "Vocabulário",
  Comprehension: "Compreensão",
  reading: "Leitura",
  writing: "Escrita",
  vocabulary: "Vocabulário",
  comprehension: "Compreensão",
};

function mapGender(gender) {
  if (!gender) return null;
  const g = String(gender).toLowerCase();
  if (g === "male" || g === "m") return "Masculino";
  if (g === "female" || g === "f") return "Feminino";
  return gender;
}

function formatDate(isoStr) {
  if (!isoStr) return "—";
  const d = new Date(isoStr);
  return d.toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

function formatDateTime(isoStr) {
  if (!isoStr) return "—";
  const d = new Date(isoStr);
  const months = [
    "janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
  ];
  return `${d.getDate()} de ${months[d.getMonth()]} de ${d.getFullYear()}`;
}

function sessionDurationMinutes(startedAt, finishedAt) {
  if (!startedAt || !finishedAt) return null;
  const diff = new Date(finishedAt) - new Date(startedAt);
  return Math.round(diff / 60000);
}

function CategoryBar({ category, accuracy }) {
  const pct = Math.round((accuracy || 0) * 100);
  const label = CATEGORY_LABELS[category] || category;
  return (
    <div className="ad-category-row">
      <span className="ad-category-label">{label}</span>
      <div className="ad-category-track">
        <div className="ad-category-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="ad-category-pct">{pct}%</span>
    </div>
  );
}

function SessionCard({ session, onClick }) {
  const answers = Array.isArray(session.answers) ? session.answers : [];
  const totalAnswers = answers.length;
  const correctAnswers = answers.filter((a) => a.isCorrect).length;
  const accuracyPct = totalAnswers > 0 ? Math.round((correctAnswers / totalAnswers) * 100) : 0;
  const durationMin = sessionDurationMinutes(session.startedAt, session.finishedAt);
  const name = session.name || session.sessionName || session.activityName || "Sessão";

  return (
    <div
      className="ad-session"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick(e);
        }
      }}
    >
      <div className="ad-session__main">
        <img src={calendarIcon} alt="" className="ad-session__icon" />
        <div className="ad-session__meta">
          <p className="ad-session__name">{name}</p>
          <p className="ad-session__date">{formatDateTime(session.startedAt || session.date || session.createdAt)}</p>
        </div>
      </div>

      <div className="ad-session__stat">
        <span className="ad-session__stat-label">Duração</span>
        <span className="ad-session__stat-value">{durationMin != null ? `${durationMin} min` : "—"}</span>
      </div>

      <div className="ad-session__stat">
        <span className="ad-session__stat-label">Taxa de Acerto</span>
        <span className="ad-session__stat-value">{totalAnswers > 0 ? `${accuracyPct}%` : "—"}</span>
      </div>

      <div className="ad-session__action">
        <button className="ds-btn ds-btn--secondary ds-btn--sm ad-session__btn">
          Editar Observação
        </button>
      </div>
    </div>
  );
}

function snapshotToAnalysisData(snapshot) {
  const categoriesObj = {};
  (snapshot.categories || []).forEach((c) => {
    categoriesObj[c.category.toLowerCase()] = c;
  });
  return {
    categories: categoriesObj,
    total: {
      total: snapshot.totalQuestions || 0,
      correct: snapshot.totalCorrect || 0,
      accuracy: snapshot.accuracy || 0,
    },
  };
}

function AnalysisReportCard({ report, student, onDownload, downloading }) {
  const pct = Math.round((report.accuracy || 0) * 100);
  return (
    <div className="ad-doc ad-doc--report">
      <img src={docIcon} alt="" className="ad-doc__icon" />
      <div className="ad-doc__info">
        <div className="ad-doc__title-row">
          <strong className="ad-doc__title">Relatório Pedagógico</strong>
          <span className="ad-doc__badge ad-doc__badge--report">Gerado</span>
        </div>
        <small className="ad-doc__date">{formatDate(report.generatedAt)}</small>
      </div>
      <span className="ad-doc__accuracy">{pct}% acertos • {report.totalQuestions || 0} questões</span>
      <button
        className="ad-doc__download ad-doc__download--report"
        onClick={() => onDownload(report)}
        disabled={downloading}
        title="Baixar PDF"
        aria-label="Baixar PDF"
      >
        {downloading ? "…" : "↓"}
      </button>
    </div>
  );
}

function AttachedDocumentCard({ doc }) {
  return (
    <div className="ad-doc ad-doc--attachment">
      <img src={attachmentIcon} alt="" className="ad-doc__icon" />
      <div className="ad-doc__info">
        <div className="ad-doc__title-row">
          <strong className="ad-doc__title">{doc.name}</strong>
          <span className="ad-doc__badge ad-doc__badge--attachment">Anexado</span>
        </div>
        <small className="ad-doc__date">Anexado em {formatDateTime(doc.uploadedAt)}</small>
      </div>
      <a
        href={doc.url}
        target="_blank"
        rel="noopener noreferrer"
        className="ad-doc__download ad-doc__download--attachment"
        title="Abrir documento"
        aria-label="Abrir documento"
      >
        ↓
      </a>
    </div>
  );
}

function AlunoDetalhe() {
  const navigate = useNavigate();
  const location = useLocation();
  const { studentId: paramId } = useParams();
  const studentId = paramId || location.state?.studentId;

  const [studentDetails, setStudentDetails] = useState(null);
  const [educatorDetails, setEducatorDetails] = useState(null);
  const [progressData, setProgressData] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [analysisHistory, setAnalysisHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(location.state?.openTab || "progresso");
  const [downloadingId, setDownloadingId] = useState(null);
  const [uploadingDocument, setUploadingDocument] = useState(false);
  const documentInputRef = useRef(null);
  const tabsRef = useRef(null);

  // Keep the active tab visible when the segmented control scrolls (mobile).
  useEffect(() => {
    const list = tabsRef.current;
    const active = list?.querySelector('[aria-selected="true"]');
    if (!list || !active) return;
    const left = active.offsetLeft - list.offsetLeft;
    const right = left + active.offsetWidth;
    if (left < list.scrollLeft) list.scrollLeft = left - 8;
    else if (right > list.scrollLeft + list.clientWidth) list.scrollLeft = right - list.clientWidth + 8;
  }, [activeTab, isLoading]);

  const [anamneseLoading, setAnamneseLoading] = useState(false);
  const [anamneseTemplates, setAnamneseTemplates] = useState([]);
  const [anamneseResponses, setAnamneseResponses] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [anamneseDropdownOpen, setAnamneseDropdownOpen] = useState(false);
  const [anamneseSearch, setAnamneseSearch] = useState("");

  const [currentSessionsPage, setCurrentSessionsPage] = useState(1);
  const SESSIONS_PER_PAGE = 4;

  useEffect(() => {
    if (!studentId) {
      setIsLoading(false);
      alert("Erro: ID do aluno não fornecido.");
      navigate("/alunos");
      return;
    }

    const fetchAll = async () => {
      try {
        const token = localStorage.getItem("authToken");
        const config = { headers: { Authorization: `Bearer ${token}` } };

        const [educatorRes, studentRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/educator/me`, config).catch(() => ({ data: {} })),
          axios.get(`${API_BASE_URL}/student`, config),
        ]);

        const educatorData = educatorRes.data || {};
        setEducatorDetails({
          name: educatorData.name || educatorData.fullName || educatorData.username || "Profissional responsável",
          photoUrl: educatorData.photoUrl || "",
        });

        const list = Array.isArray(studentRes.data) ? studentRes.data : studentRes.data?.students || [];
        const studentData = list.find((s) => String(s.id) === String(studentId));
        
        if (!studentData) {
          alert("Aluno não encontrado.");
          setIsLoading(false);
          return;
        }
        setStudentDetails(studentData);

        try {
          const analysisRes = await axios.get(`${API_BASE_URL}/task-notebook-session/analysis/student/${studentId}`, config);
          const analysisData = analysisRes.data || {};
          
          const categoriesRaw = analysisData.categories || {};
          const categoriesArray = Array.isArray(categoriesRaw) ? categoriesRaw : Object.values(categoriesRaw);
          setProgressData(categoriesArray);

          const sessionsRaw = Array.isArray(analysisData.sessions) ? analysisData.sessions : [];
          const sorted = [...sessionsRaw].sort((a, b) => new Date(b.startedAt || 0) - new Date(a.startedAt || 0));
          setSessions(sorted);
        } catch (err) {
          console.error("Sem dados de sessões prévias para este aluno.", err);
        }

        try {
          const historyRes = await axios.get(`${API_BASE_URL}/task-notebook-session/analysis/student/${studentId}/history`, config);
          setAnalysisHistory(Array.isArray(historyRes.data) ? historyRes.data : []);
        } catch (err) {
          console.error("Não foi possível carregar o histórico de relatórios.", err);
        }

      } catch (error) {
        alert("Erro ao carregar dados do aluno.");
        navigate("/alunos");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAll();
  }, [studentId, navigate]);

  useEffect(() => {
    if (activeTab !== "anamnese" || !studentId) return;
    let cancelled = false;

    const loadAnamneseData = async () => {
      setAnamneseLoading(true);
      try {
        const token = localStorage.getItem("authToken");
        const config = { headers: { Authorization: `Bearer ${token}` } };

        const [templatesRes, responsesRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/anamnese/templates`, config),
          axios.get(`${API_BASE_URL}/anamnese/responses/student/${studentId}`, config).catch(() => ({ data: [] })),
        ]);

        if (cancelled) return;

        const templates = Array.isArray(templatesRes.data) ? templatesRes.data : [];
        const responses = Array.isArray(responsesRes.data) ? responsesRes.data : [];
        setAnamneseTemplates(templates);
        setAnamneseResponses(responses);

        const persistedId = localStorage.getItem(`anamnese_template_${studentId}`);
        if (persistedId) {
          setSelectedTemplateId(persistedId);
          const tmpl = templates.find((t) => t.id === persistedId);
          setSelectedTemplate(tmpl || null);
        }
      } catch (err) {
        console.error("Erro ao carregar anamnese:", err);
      } finally {
        if (!cancelled) setAnamneseLoading(false);
      }
    };

    loadAnamneseData();
    return () => { cancelled = true; };
  }, [activeTab, studentId]);

  const handleDownloadReport = async (report) => {
    if (downloadingId) return;
    setDownloadingId(report.id);
    try {
      const token = localStorage.getItem("authToken");
      const config = { headers: { Authorization: `Bearer ${token}` } };

      const freshRes = await axios.get(`${API_BASE_URL}/task-notebook-session/analysis/student/${studentId}`, config);
      const sessionsData = Array.isArray(freshRes.data.sessions) ? freshRes.data.sessions : [];

      let anamneseData = null;
      try {
        const templateId = localStorage.getItem(`anamnese_template_${studentId}`);
        if (templateId) {
          const [templateRes, responsesRes] = await Promise.all([
            axios.get(`${API_BASE_URL}/anamnese/templates/${templateId}`, config),
            axios.get(`${API_BASE_URL}/anamnese/responses/student/${studentId}`, config),
          ]);
          const responses = Array.isArray(responsesRes.data) ? responsesRes.data : [];
          const response = responses.find((r) => r.templateId === templateId) || null;
          anamneseData = { template: templateRes.data, response };
        }
      } catch (err) {
        console.error("Erro ao buscar anamnese para PDF:", err);
      }

      const analysisData = snapshotToAnalysisData(report);
      const blob = await pdf(
        <ReportPDF
          student={studentDetails}
          analysisData={analysisData}
          sessions={sessionsData}
          includeMetrics={true}
          includeObservations={true}
          includeAnamnese={!!anamneseData}
          anamneseData={anamneseData}
        />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Relatorio_${studentDetails?.name || "aluno"}_${formatDate(report.generatedAt)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      alert("Não foi possível gerar o PDF.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleGerarRelatorio = () => {
    navigate("/MainReport", { state: { preSelectedStudentId: studentId } });
  };

  const handleAttachDocumentClick = () => {
    if (uploadingDocument) return;
    documentInputRef.current?.click();
  };

  const handleDocumentFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingDocument(true);
    try {
      const token = localStorage.getItem("authToken");
      const form = new FormData();
      form.append("document", file);

      const res = await axios.post(
        `${API_BASE_URL}/student/${studentId}/documents`,
        form,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setStudentDetails(res.data);
    } catch (err) {
      const errorMessages = {
        FILE_REQUIRED: "Nenhum arquivo foi selecionado.",
        "THIS FILE IS TO LARGE": "O arquivo excede o limite de 10 MB.",
        STUDENT_NOT_ASSIGNED_TO_CURRENT_EDUCATOR: "Este aluno não pertence a você.",
        STUDENT_NOT_FOUND: "Aluno não encontrado.",
        EDUCATOR_NOT_FOUND: "Educador não encontrado.",
      };
      const serverMessage = err?.response?.data?.message;
      alert(errorMessages[serverMessage] || "Não foi possível anexar o documento. Tente novamente.");
    } finally {
      setUploadingDocument(false);
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentSessionsPage(1);
  };

  const handleSelectAnamneseTemplate = (templateId) => {
    const tmpl = anamneseTemplates.find((t) => t.id === templateId);
    setSelectedTemplateId(templateId);
    setSelectedTemplate(tmpl || null);
    localStorage.setItem(`anamnese_template_${studentId}`, templateId);
    setAnamneseDropdownOpen(false);
    setAnamneseSearch("");
  };

  const handleChangeAnamneseTemplate = () => {
    setSelectedTemplateId(null);
    setSelectedTemplate(null);
    setAnamneseDropdownOpen(false);
    setAnamneseSearch("");
    localStorage.removeItem(`anamnese_template_${studentId}`);
  };

  if (isLoading) {
    return (
      <div className="ds-page ad-page">
        <Navbar activePage="students" />
        <main className="ds-container ad-main">
          <p className="ad-state-text">Carregando detalhes do aluno...</p>
        </main>
      </div>
    );
  }

  if (!studentDetails) {
    return (
      <div className="ds-page ad-page">
        <Navbar activePage="students" />
        <main className="ds-container ad-main">
          <p className="ad-state-text">Aluno não encontrado.</p>
        </main>
      </div>
    );
  }

  const { name, age, dateOfBirth, birthDate, gender, road, housenumber, learningTopics, photoUrl, documents } = studentDetails;
  const attachedDocuments = Array.isArray(documents) ? documents : [];
  const genderLabel = mapGender(gender);
  const educatorName = educatorDetails?.name || "Profissional responsável";
  const address = [road, housenumber].filter(Boolean).join(", ");
  const topicsText = Array.isArray(learningTopics) ? learningTopics.join(", ") : learningTopics || "Sem objetivo definido";
  const birthDateDisplay = dateOfBirth || birthDate ? formatDate(dateOfBirth || birthDate) : null;

  const currentAnamneseResponse = selectedTemplateId
    ? (anamneseResponses.find((r) => r.templateId === selectedTemplateId) || null)
    : null;

  const indexOfLastSession = currentSessionsPage * SESSIONS_PER_PAGE;
  const indexOfFirstSession = indexOfLastSession - SESSIONS_PER_PAGE;
  const paginatedSessions = sessions.slice(indexOfFirstSession, indexOfLastSession);
  const totalSessionsPages = Math.ceil(sessions.length / SESSIONS_PER_PAGE);

  return (
    <div className="ds-page ad-page">
      <Navbar activePage="students" />

      <main className="ds-container ad-main">
        <header className="ds-page-header ad-header">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="ds-back-btn"
            aria-label="Voltar"
          >
            <BackArrowIcon />
          </button>
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Perfil do Aluno</h1>
            <p className="ds-page-header__subtitle">Informações detalhadas e acompanhamento.</p>
          </div>
        </header>

        <section className="ad-card ad-profile">
          <div className="ad-profile__top">
            <div className="ad-profile__identity">
              <img
                src={photoUrl || iconRandom}
                alt={name}
                className="ad-avatar"
                onError={(e) => { e.currentTarget.src = iconRandom; }}
              />
              <div className="ad-profile__main">
                <h2 className="ad-profile__name">{name}</h2>
                <p className="ad-profile__meta">{age} anos{genderLabel ? ` • ${genderLabel}` : ""}</p>
              </div>
            </div>
            <div className="ad-profile__actions">
              <button className="ds-btn ds-btn--secondary ad-btn-report" onClick={handleGerarRelatorio}>
                <img src={docIcon} alt="" className="ad-btn-icon ad-btn-icon--teal" />
                Gerar Relatório
              </button>
              <button
                className="ds-btn ds-btn--primary"
                onClick={() => navigate("/EditStudent", { state: { studentId } })}
              >
                <img src={editIcon} alt="" className="ad-btn-icon ad-btn-icon--dark" />
                Editar Perfil
              </button>
            </div>
          </div>

          <div className="ad-details">
            {birthDateDisplay && (
              <div className="ad-detail">
                <span className="ad-detail__label">Data de Nascimento</span>
                <span className="ad-detail__value">{birthDateDisplay}</span>
              </div>
            )}
            <div className="ad-detail">
              <span className="ad-detail__label">Profissional Responsável</span>
              <span className="ad-detail__value">{educatorName}</span>
            </div>
            {address && (
              <div className="ad-detail ad-detail--full">
                <span className="ad-detail__label">Endereço</span>
                <span className="ad-detail__value">{address}</span>
              </div>
            )}
            <div className="ad-detail ad-detail--full">
              <span className="ad-detail__label">Objetivo de Acompanhamento</span>
              <span className="ad-detail__value">{topicsText}</span>
            </div>
          </div>
        </section>

        <div ref={tabsRef} className="ds-segmented ds-segmented--block ad-tabs" role="tablist" aria-label="Seções do perfil">
          {Object.keys(TAB_LABELS).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={`ds-segmented__item${activeTab === tab ? " is-active" : ""}`}
              onClick={() => handleTabChange(tab)}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>

        {activeTab === "progresso" && (
          <div className="ad-card ad-panel" role="tabpanel">
            <section className="ad-section">
              <h3 className="ad-section-title">Progresso por Categoria</h3>
              {progressData.length === 0 ? (
                <p className="ad-empty">Nenhuma sessão realizada ainda.</p>
              ) : (
                <div className="ad-categories">
                  {progressData.map((item, i) => (
                    <CategoryBar key={i} category={item.category} accuracy={item.accuracy} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "sessoes" && (
          <div className="ad-card ad-panel" role="tabpanel">
            <section className="ad-section">
              <h3 className="ad-section-title">Histórico de Sessões</h3>
              {sessions.length === 0 ? (
                <p className="ad-empty">Nenhuma atividade registrada.</p>
              ) : (
                <>
                  <div className="ad-sessions">
                    {paginatedSessions.map((s) => (
                      <SessionCard
                        key={s.id}
                        session={s}
                        onClick={() => navigate("/ReportSession", { state: { sessionId: s.id } })}
                      />
                    ))}
                  </div>
                  
                  <PageTurner
                    currentPage={currentSessionsPage}
                    totalPages={totalSessionsPages}
                    onPageChange={setCurrentSessionsPage}
                  />
                </>
              )}
            </section>
          </div>
        )}

        {activeTab === "documentos" && (
          <div className="ad-card ad-panel" role="tabpanel">
            <div className="ad-doc-header">
              <h3 className="ad-section-title">Documentos do Aluno</h3>
              <div className="ad-doc-header__actions">
                <button className="ad-doc-btn ad-doc-btn--report" onClick={handleGerarRelatorio}>
                  <img src={docIcon} alt="" className="ad-doc-btn__icon" />
                  Gerar Relatório
                </button>
                <button
                  className="ad-doc-btn ad-doc-btn--attach"
                  onClick={handleAttachDocumentClick}
                  disabled={uploadingDocument}
                >
                  <img src={uploadIcon} alt="" className="ad-doc-btn__icon" />
                  {uploadingDocument ? "Enviando..." : "Anexar Documento"}
                </button>
                <input
                  type="file"
                  ref={documentInputRef}
                  onChange={handleDocumentFileChange}
                  className="ad-hidden-input"
                />
              </div>
            </div>

            <section className="ad-subsection">
              <h4 className="ad-subsection-title">Relatórios Gerados</h4>
              {analysisHistory.length === 0 ? (
                <p className="ad-empty">Nenhum relatório gerado ainda. Clique em "Gerar Relatório" para criar o primeiro.</p>
              ) : (
                <div className="ad-doc-list">
                  {analysisHistory.map((report) => (
                    <AnalysisReportCard
                      key={report.id}
                      report={report}
                      student={studentDetails}
                      onDownload={handleDownloadReport}
                      downloading={downloadingId === report.id}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="ad-subsection">
              <h4 className="ad-subsection-title">Documentos Anexados</h4>
              {attachedDocuments.length === 0 ? (
                <p className="ad-empty">Nenhum documento anexado ainda. Clique em "Anexar Documento" para adicionar o primeiro.</p>
              ) : (
                <div className="ad-doc-list">
                  {attachedDocuments.map((doc) => (
                    <AttachedDocumentCard key={doc.id} doc={doc} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "anamnese" && (
          <div className="ad-card ad-panel" role="tabpanel">
            {anamneseLoading ? (
              <p className="ad-empty">Carregando...</p>
            ) : !selectedTemplateId ? (
              <div className="ad-an-selector">
                <h3 className="ad-an-selector-title">Selecionar Modelo de Anamnese</h3>
                <p className="ad-an-selector-subtitle">
                  Escolha qual protocolo clínico aplicar para este paciente
                </p>
                <div className="ad-an-dropdown-wrapper">
                  <button
                    className="ad-an-dropdown-trigger"
                    onClick={() => setAnamneseDropdownOpen((o) => !o)}
                    aria-haspopup="listbox"
                    aria-expanded={anamneseDropdownOpen}
                  >
                    <span>Buscar modelo de anamnese...</span>
                    <svg className="ad-an-dropdown-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {anamneseDropdownOpen && (
                    <div className="ad-an-dropdown-menu">
                      <input
                        className="ad-an-dropdown-search"
                        type="text"
                        placeholder="Pesquisar..."
                        value={anamneseSearch}
                        onChange={(e) => setAnamneseSearch(e.target.value)}
                        autoFocus
                      />
                      <div className="ad-an-dropdown-list" role="listbox">
                        {anamneseTemplates
                          .filter((t) =>
                            t.title.toLowerCase().includes(anamneseSearch.toLowerCase())
                          )
                          .map((t) => (
                            <div
                              key={t.id}
                              className="ad-an-dropdown-item"
                              onClick={() => handleSelectAnamneseTemplate(t.id)}
                              role="option"
                              aria-selected={false}
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  handleSelectAnamneseTemplate(t.id);
                                }
                              }}
                            >
                              <span className="ad-an-dropdown-item-title">{t.title}</span>
                              {t.description && (
                                <span className="ad-an-dropdown-item-desc">{t.description}</span>
                              )}
                            </div>
                          ))}
                        {anamneseTemplates.filter((t) =>
                          t.title.toLowerCase().includes(anamneseSearch.toLowerCase())
                        ).length === 0 && (
                          <div className="ad-an-dropdown-empty">Nenhum modelo encontrado</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="ad-an-view-header">
                  <div className="ad-an-view-header-left">
                    <h3 className="ad-an-view-title">
                      {selectedTemplate?.title || "Anamnese"}
                    </h3>
                    {!currentAnamneseResponse && (
                      <button
                        className="ad-an-change-btn"
                        onClick={handleChangeAnamneseTemplate}
                      >
                        Trocar modelo
                      </button>
                    )}
                  </div>
                  <button
                    className="ds-btn ds-btn--primary ad-an-edit"
                    onClick={() =>
                      navigate("/anamnese/responder", {
                        state: {
                          templateId: selectedTemplateId,
                          studentId,
                          responseId: currentAnamneseResponse?.id || null,
                        },
                      })
                    }
                  >
                    <img src={editIcon} alt="" className="ad-btn-icon ad-btn-icon--dark" />
                    {currentAnamneseResponse ? "Editar Anamnese" : "Preencher Anamnese"}
                  </button>
                </div>

                {currentAnamneseResponse && (
                  <div className="ad-an-info-bar">
                    <span>
                      <strong>Última atualização:</strong>{" "}
                      {formatDateTime(currentAnamneseResponse.answeredAt)}
                    </span>
                    <span>
                      <strong>Profissional:</strong> {educatorDetails?.name || "—"}
                    </span>
                  </div>
                )}

                {!currentAnamneseResponse && (
                  <p className="ad-empty">
                    Nenhuma resposta registrada. Clique em "Preencher Anamnese" para começar.
                  </p>
                )}

                {currentAnamneseResponse && selectedTemplate && (
                  <div className="ad-an-questions-view">
                    {[...(selectedTemplate.questions || [])]
                      .sort((a, b) => a.order - b.order)
                      .map((q) => {
                        const answer = (currentAnamneseResponse.answers || []).find(
                          (a) => a.questionId === q.id
                        );
                        let answerDisplay = "—";
                        if (answer) {
                          if (q.type === "Descriptive") {
                            answerDisplay = answer.textValue || "—";
                          } else if (q.type === "MultipleChoice") {
                            const opt = (q.options || []).find(
                              (o) => o.id === answer.selectedOptionId
                            );
                            answerDisplay = opt ? opt.text : "—";
                          } else if (q.type === "Checkbox") {
                            const ids = answer.selectedOptionIds || [];
                            const texts = ids
                              .map((id) => {
                                const opt = (q.options || []).find((o) => o.id === id);
                                return opt ? opt.text : id;
                              })
                              .join(", ");
                            answerDisplay = texts || "—";
                          } else if (q.type === "FileUpload") {
                            answerDisplay = answer.fileUrl ? (
                              <a
                                href={answer.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ad-an-file-link"
                              >
                                Ver arquivo
                              </a>
                            ) : "—";
                          }
                        }
                        return (
                          <div key={q.id} className="ad-an-q-row">
                            <div className="ad-an-q-text">{q.text}</div>
                            <div className="ad-an-q-answer">{answerDisplay}</div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default AlunoDetalhe;