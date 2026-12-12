import React, { useCallback, useEffect, useRef, useState } from "react";
import "./style.css";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner/index.js";
import Tabs, { TabPanel } from "../../components/ui/Tabs";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import { useSession } from "../../auth/SessionProvider";
import { patientPermissions } from "../../auth/permissions";
import api, { getApiError } from "../../api/client";
import { getStudent, listStudentOverview } from "../../api/students";
import PendingsSection from "../../features/patients/PendingsSection";
import ArchivedBanner from "../../features/patients/ArchivedBanner";
import WhoFollowsSection from "../../features/patients/WhoFollowsSection";
import useArchivePatient from "../../features/patients/useArchivePatient";
import PatientPlansTab from "../../features/plans/PatientPlansTab";
import PatientEvolutionTab from "../../features/evolution/PatientEvolutionTab";
import PatientAssessmentsTab from "../../features/assessments/PatientAssessmentsTab";
import calendarIcon from "../../assets/images/blue-schedule-icon.png";
import ProfileCard from "./ProfileCard";
import DocumentsTab from "./DocumentsTab";
import AnamneseTab from "./AnamneseTab";
import { formatLongDate } from "./helpers";

const enc = encodeURIComponent;

const TAB_ITEMS = [
  { key: "progresso", label: "Progresso" },
  { key: "sessoes", label: "Sessões" },
  { key: "planos", label: "Planos" },
  { key: "evolucao", label: "Evolução" },
  { key: "avaliacoes", label: "Avaliações" },
  { key: "documentos", label: "Documentos" },
  { key: "anamnese", label: "Anamnese" },
];
const TAB_KEYS = TAB_ITEMS.map((t) => t.key);
const ID_PREFIX = "pd";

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
          <p className="ad-session__date">{formatLongDate(session.startedAt || session.date || session.createdAt)}</p>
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
        <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm ad-session__btn">
          Editar Observação
        </button>
      </div>
    </div>
  );
}

function PageShell({ children }) {
  return (
    <div className="ds-page ad-page">
      <Navbar activePage="students" />
      <main className="ds-container ad-main">{children}</main>
    </div>
  );
}

function AlunoDetalhe() {
  const navigate = useNavigate();
  const location = useLocation();
  const { me } = useSession();
  const { studentId: paramId } = useParams();
  const studentId = paramId || (location.state && location.state.studentId);
  const requestedTab = location.state && location.state.openTab;

  const [student, setStudent] = useState(null);
  const [loadError, setLoadError] = useState(null); // null | "notfound" | "forbidden" | "error"
  const [loading, setLoading] = useState(Boolean(studentId));
  const [accessLost, setAccessLost] = useState(false);
  const [overview, setOverview] = useState(null);
  const [progressData, setProgressData] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [analysisHistory, setAnalysisHistory] = useState([]);
  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(requestedTab) ? requestedTab : "progresso");
  const [sessionsPage, setSessionsPage] = useState(1);
  const SESSIONS_PER_PAGE = 4;
  const tabsWrapRef = useRef(null);

  const archived = Boolean(student && student.status === "ARCHIVED");

  const load = useCallback(async () => {
    if (!studentId) {
      setLoadError("notfound");
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const data = await getStudent(studentId);
      setStudent(data);
    } catch (err) {
      const e = getApiError(err);
      if (e.status === 403) setLoadError("forbidden");
      else if (e.status === 404) setLoadError("notfound");
      else setLoadError("error");
      setLoading(false);
      return;
    }
    setLoading(false);

    try {
      const { data } = await api.get(`/task-notebook-session/analysis/student/${enc(studentId)}`);
      const analysis = data || {};
      const raw = analysis.categories || {};
      setProgressData(Array.isArray(raw) ? raw : Object.values(raw));
      const sessionsRaw = Array.isArray(analysis.sessions) ? analysis.sessions : [];
      setSessions([...sessionsRaw].sort((a, b) => new Date(b.startedAt || 0) - new Date(a.startedAt || 0)));
    } catch (err) {
      // No previous sessions for this patient.
    }
    try {
      const { data } = await api.get(`/task-notebook-session/analysis/student/${enc(studentId)}/history`);
      setAnalysisHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      // Reports history is optional.
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  // Overview (status + pendings): never blocks the page; refetched on focus.
  const refreshOverview = useCallback(async () => {
    try {
      const list = await listStudentOverview("ACTIVE");
      setOverview(list.find((o) => String(o.studentId) === String(studentId)) || null);
    } catch (err) {
      setOverview(null);
    }
  }, [studentId]);

  const studentLoaded = Boolean(student);
  useEffect(() => {
    if (!studentLoaded || archived) {
      setOverview(null);
      return undefined;
    }
    refreshOverview();
    const onFocus = () => {
      if (document.visibilityState !== "hidden") refreshOverview();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [studentLoaded, archived, refreshOverview]);

  // Keep the active tab visible when the tab list scrolls (mobile).
  useEffect(() => {
    const list = tabsWrapRef.current && tabsWrapRef.current.querySelector('[role="tablist"]');
    const active = list && list.querySelector('[aria-selected="true"]');
    if (!list || !active) return;
    const left = active.offsetLeft - list.offsetLeft;
    const right = left + active.offsetWidth;
    if (left < list.scrollLeft) list.scrollLeft = left - 8;
    else if (right > list.scrollLeft + list.clientWidth) list.scrollLeft = right - list.clientWidth + 8;
  }, [activeTab, loading, studentLoaded]);

  const handleUpdated = useCallback((updated) => {
    setStudent((prev) => ({
      ...updated,
      access: updated.access || (prev && prev.access),
      ownerName: updated.ownerName || (prev && prev.ownerName),
    }));
  }, []);

  const handleArchiveUpdated = useCallback(
    (updated) => {
      handleUpdated(updated);
      refreshOverview();
    },
    [handleUpdated, refreshOverview]
  );

  const reloadStudent = useCallback(async () => {
    try {
      handleUpdated(await getStudent(studentId));
    } catch (err) {
      // Keep what is on screen.
    }
  }, [studentId, handleUpdated]);

  const { archive, reactivate, busy } = useArchivePatient({
    student: student || {},
    onUpdated: handleArchiveUpdated,
    onNotFound: () => {
      setStudent(null);
      setLoadError("notfound");
    },
  });

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSessionsPage(1);
  };

  const backToList = () => navigate("/alunos");
  const backAction = { label: "Voltar para a lista", onClick: backToList };

  if (loading) {
    return (
      <PageShell>
        <LoadingState message="Carregando detalhes do aluno..." />
      </PageShell>
    );
  }

  if (loadError === "notfound") {
    return (
      <PageShell>
        <ErrorState title="Paciente não encontrado" secondaryAction={backAction} />
      </PageShell>
    );
  }
  if (loadError === "forbidden") {
    return (
      <PageShell>
        <ErrorState title="Sem acesso" message="Você não tem acesso a este paciente." secondaryAction={backAction} />
      </PageShell>
    );
  }
  if (loadError === "error" || !student) {
    return (
      <PageShell>
        <ErrorState message="Não foi possível carregar o aluno." onRetry={load} secondaryAction={backAction} />
      </PageShell>
    );
  }
  if (accessLost) {
    return (
      <PageShell>
        <EmptyState
          title="Você não acompanha mais este paciente."
          actions={
            <button type="button" className="ds-btn ds-btn--primary" onClick={backToList}>
              Voltar para a lista
            </button>
          }
        />
      </PageShell>
    );
  }

  const perms = patientPermissions(student, me && me.clinic);
  const { isOwner, canCreateRecords } = perms;
  const canEdit = canCreateRecords;
  const professionalName = perms.isShared ? student.ownerName : me && me.name;
  const seamProps = { student, canEdit, isOwner };

  const paginated = sessions.slice((sessionsPage - 1) * SESSIONS_PER_PAGE, sessionsPage * SESSIONS_PER_PAGE);
  const totalPages = Math.ceil(sessions.length / SESSIONS_PER_PAGE);
  const isActive = (k) => activeTab === k;

  return (
    <PageShell>
      <header className="ds-page-header ad-header">
        <button type="button" onClick={() => navigate(-1)} className="ds-back-btn" aria-label="Voltar">
          <BackArrowIcon />
        </button>
        <div className="ds-page-header__text">
          <h1 className="ds-page-header__title">Perfil do Aluno</h1>
          <p className="ds-page-header__subtitle">Informações detalhadas e acompanhamento.</p>
        </div>
      </header>

      {archived && (
        <ArchivedBanner student={student} canReactivate={isOwner} busy={busy} onReactivate={reactivate} />
      )}

      <ProfileCard student={student} me={me} overview={overview} perms={perms} studentId={studentId} />

      <div className="ad-side">
        <PendingsSection overview={overview} studentId={studentId} onTab={handleTabChange} />
        <WhoFollowsSection
          student={student}
          onTransferred={() => navigate("/alunos", { replace: true })}
          onAccessLost={() => setAccessLost(true)}
        />
      </div>

      <div ref={tabsWrapRef} className="ad-tabs-wrap">
        <Tabs
          items={TAB_ITEMS}
          value={activeTab}
          onChange={handleTabChange}
          idPrefix={ID_PREFIX}
          ariaLabel="Seções do perfil"
          className="ad-tabs"
        />
      </div>

      <TabPanel idPrefix={ID_PREFIX} tabKey="progresso" active={isActive("progresso")}>
        {isActive("progresso") && (
          <div className="ds-card ad-panel">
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
      </TabPanel>

      <TabPanel idPrefix={ID_PREFIX} tabKey="sessoes" active={isActive("sessoes")}>
        {isActive("sessoes") && (
          <div className="ds-card ad-panel">
            <section className="ad-section">
              <h3 className="ad-section-title">Histórico de Sessões</h3>
              {sessions.length === 0 ? (
                <p className="ad-empty">Nenhuma atividade registrada.</p>
              ) : (
                <>
                  <div className="ad-sessions">
                    {paginated.map((s) => (
                      <SessionCard
                        key={s.id}
                        session={s}
                        onClick={() => navigate("/ReportSession", { state: { sessionId: s.id } })}
                      />
                    ))}
                  </div>
                  <PageTurner currentPage={sessionsPage} totalPages={totalPages} onPageChange={setSessionsPage} />
                </>
              )}
            </section>
          </div>
        )}
      </TabPanel>

      <TabPanel idPrefix={ID_PREFIX} tabKey="planos" active={isActive("planos")}>
        {isActive("planos") && <PatientPlansTab {...seamProps} />}
      </TabPanel>

      <TabPanel idPrefix={ID_PREFIX} tabKey="evolucao" active={isActive("evolucao")}>
        {isActive("evolucao") && <PatientEvolutionTab {...seamProps} />}
      </TabPanel>

      <TabPanel idPrefix={ID_PREFIX} tabKey="avaliacoes" active={isActive("avaliacoes")}>
        {isActive("avaliacoes") && <PatientAssessmentsTab {...seamProps} />}
      </TabPanel>

      <TabPanel idPrefix={ID_PREFIX} tabKey="documentos" active={isActive("documentos")}>
        {isActive("documentos") && (
          <DocumentsTab
            student={student}
            studentId={studentId}
            canManageDocuments={perms.canManageDocuments}
            analysisHistory={analysisHistory}
            onStudentUpdated={handleUpdated}
            onOwnerOnlyDenied={reloadStudent}
          />
        )}
      </TabPanel>

      <TabPanel idPrefix={ID_PREFIX} tabKey="anamnese" active={isActive("anamnese")}>
        {isActive("anamnese") && (
          <AnamneseTab
            student={student}
            studentId={studentId}
            canEdit={canEdit}
            professionalName={professionalName}
          />
        )}
      </TabPanel>

      {perms.canArchive && !archived && (
        <div className="ad-archive">
          <button type="button" className="ds-btn ds-btn--ghost ad-archive__btn" onClick={archive} disabled={busy}>
            Arquivar paciente
          </button>
        </div>
      )}
    </PageShell>
  );
}

export default AlunoDetalhe;
