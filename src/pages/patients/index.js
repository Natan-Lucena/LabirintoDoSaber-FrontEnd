import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner/index.js";
import Avatar from "../../components/ui/Avatar";
import StatusBadge from "../../components/ui/StatusBadge";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import addIcon from "../../assets/images/icon-button-aluno.png";
import CreateStudentModal from "../../components/ui/CreateStudentModal/index.js";
import api from "../../api/client";
import { listStudents, listStudentOverview, listMyAppointments } from "../../api/students";
import { statusOrTopic, visiblePendings } from "../../features/patients/overview";
import { formatDateShort, formatTime, toDateOnly, todayDateOnly } from "../../lib/dates";

const ITEMS_PER_PAGE = 4;

const FILTERS = [
  { key: "all", label: "Todos" },
  { key: "today", label: "Com sessão hoje" },
  { key: "pendings", label: "Pendências" },
  { key: "archived", label: "Arquivados" },
];

function normalize(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

function sortByName(list) {
  return [...list].sort((a, b) =>
    String(a.name || "").localeCompare(String(b.name || ""), "pt-BR", { sensitivity: "base" })
  );
}

function nextAppointmentLabel(next) {
  if (!next || !next.scheduledAt) return "";
  const time = formatTime(next.scheduledAt);
  if (toDateOnly(next.scheduledAt) === todayDateOnly()) return `Hoje às ${time}`;
  return `${formatDateShort(next.scheduledAt)} às ${time}`;
}

function StudentCard({ aluno, overview, archived, onOpen, onObserve, progress }) {
  const cardRef = useRef(null);

  useEffect(() => {
    if (archived) return undefined;
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      onObserve(aluno.id);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onObserve(aluno.id);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [aluno.id, archived, onObserve]);

  const pct = progress?.accuracy != null ? Math.round(progress.accuracy * 100) : null;
  const progressLoading = progress?.loading;
  const status = archived ? "" : statusOrTopic(overview, aluno);
  const metaParts = [aluno.age != null && aluno.age !== "" ? `${aluno.age} anos` : null, status || null].filter(Boolean);
  const pendingCount = archived
    ? 0
    : visiblePendings(overview).reduce((sum, p) => sum + (p.count > 0 ? p.count : 1), 0);
  const next = archived ? "" : nextAppointmentLabel(overview?.nextAppointment);

  return (
    <article className="alunos-card" ref={cardRef}>
      <div className="alunos-card-top">
        <Avatar src={aluno.photoUrl} name={aluno.name} size={56} />
        <div className="alunos-card-info">
          <h3 className="alunos-card-name">{aluno.name}</h3>
          {metaParts.length > 0 && <p className="alunos-card-meta">{metaParts.join(" · ")}</p>}
          {archived && aluno.archivedAt && (
            <p className="alunos-card-meta">Arquivado em {formatDateShort(aluno.archivedAt)}</p>
          )}
          {(aluno.access === "SHARED" || pendingCount > 0) && (
            <div className="alunos-card-badges">
              {aluno.access === "SHARED" && (
                <StatusBadge tone="info">
                  Compartilhado por {aluno.ownerName || "colega"}
                </StatusBadge>
              )}
              {pendingCount > 0 && (
                <StatusBadge tone="warning">
                  {pendingCount} {pendingCount === 1 ? "pendência" : "pendências"}
                </StatusBadge>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          className="alunos-ver-perfil"
          onClick={() => onOpen(aluno.id)}
          aria-label={`Ver perfil de ${aluno.name}`}
        >
          Ver Perfil
        </button>
      </div>

      {next && <p className="alunos-next">Próximo atendimento: {next}</p>}

      {!archived && (
        <div className="alunos-progress">
          <div className="alunos-progress-row">
            <span className="alunos-progress-label">Progresso Geral</span>
            <span className="alunos-progress-pct">
              {progressLoading ? "..." : pct != null ? `${pct}%` : "—"}
            </span>
          </div>
          <div className="alunos-progress-bar">
            <div
              className="alunos-progress-fill"
              style={{ width: progressLoading || pct == null ? "0%" : `${pct}%` }}
            />
          </div>
        </div>
      )}
    </article>
  );
}

function AlunosPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialFilter = FILTERS.some((f) => f.key === location.state?.filter)
    ? location.state.filter
    : "all";

  const [alunos, setAlunos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [overviewMap, setOverviewMap] = useState({});
  const [overviewError, setOverviewError] = useState(false);
  const [filter, setFilter] = useState(initialFilter);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [progressMap, setProgressMap] = useState({});
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // lazy filters
  const [appts, setAppts] = useState({ status: "idle", list: [] });
  const [archivedState, setArchivedState] = useState({ status: "idle", list: [] });

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchOverview = useCallback(async () => {
    try {
      const list = await listStudentOverview("ACTIVE");
      if (!mountedRef.current) return;
      const map = {};
      list.forEach((o) => {
        if (o && o.studentId != null) map[o.studentId] = o;
      });
      setOverviewMap(map);
      setOverviewError(false);
    } catch (err) {
      if (mountedRef.current) setOverviewError(true);
    }
  }, []);

  const fetchAlunos = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const list = await listStudents("ACTIVE");
      if (!mountedRef.current) return;
      setAlunos(sortByName(list));
    } catch (err) {
      if (mountedRef.current) setLoadError(true);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  const fetchAppointments = useCallback(async () => {
    setAppts((s) => ({ ...s, status: "loading" }));
    try {
      const list = await listMyAppointments();
      if (mountedRef.current) setAppts({ status: "ok", list });
    } catch (err) {
      if (mountedRef.current) setAppts({ status: "error", list: [] });
    }
  }, []);

  const fetchArchived = useCallback(async () => {
    setArchivedState((s) => ({ ...s, status: "loading" }));
    try {
      const list = await listStudents("ARCHIVED");
      if (mountedRef.current) setArchivedState({ status: "ok", list: sortByName(list) });
    } catch (err) {
      if (mountedRef.current) setArchivedState({ status: "error", list: [] });
    }
  }, []);

  useEffect(() => {
    fetchAlunos();
    fetchOverview();
  }, [fetchAlunos, fetchOverview]);

  // freshness: refetch overview when the window/tab comes back
  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === "visible") fetchOverview();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [fetchOverview]);

  useEffect(() => {
    if (filter === "today" && appts.status === "idle") fetchAppointments();
    if (filter === "archived" && archivedState.status === "idle") fetchArchived();
  }, [filter, appts.status, archivedState.status, fetchAppointments, fetchArchived]);

  const handleOpen = useCallback((id) => navigate(`/alunos/${encodeURIComponent(id)}`), [navigate]);

  const handleObserve = useCallback((studentId) => {
    setProgressMap((prev) => {
      if (prev[studentId] !== undefined) return prev;
      api
        .get(`/task-notebook-session/analysis/student/${encodeURIComponent(studentId)}`)
        .then((res) => {
          const accuracy = res.data?.total?.accuracy ?? null;
          if (mountedRef.current) setProgressMap((p) => ({ ...p, [studentId]: { accuracy } }));
        })
        .catch(() => {
          if (mountedRef.current) setProgressMap((p) => ({ ...p, [studentId]: { accuracy: null } }));
        });
      return { ...prev, [studentId]: { loading: true } };
    });
  }, []);

  const changeFilter = (key) => {
    setFilter(key);
    setCurrentPage(1);
  };

  const handleCreated = useCallback(() => {
    fetchAlunos();
    fetchOverview();
    setArchivedState((s) => (s.status === "idle" ? s : { ...s, status: "idle" }));
  }, [fetchAlunos, fetchOverview]);

  const todayIds = useMemo(() => {
    const today = todayDateOnly();
    const ids = new Set();
    appts.list.forEach((a) => {
      if (a && a.status !== "CANCELLED" && a.scheduledAt && toDateOnly(a.scheduledAt) === today) {
        ids.add(String(a.studentId));
      }
    });
    return ids;
  }, [appts.list]);

  const isArchivedView = filter === "archived";
  const baseList = isArchivedView ? archivedState.list : alunos;
  const query = normalize(searchQuery.trim());

  const filtered = useMemo(() => {
    let list = baseList;
    if (filter === "today") list = list.filter((a) => todayIds.has(String(a.id)));
    if (filter === "pendings") list = list.filter((a) => visiblePendings(overviewMap[a.id]).length > 0);
    if (query) list = list.filter((a) => normalize(a.name).includes(query));
    return list;
  }, [baseList, filter, todayIds, overviewMap, query]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const page = Math.min(currentPage, Math.max(totalPages, 1));
  const current = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const activeCount = alunos.length;
  const eyebrow = `${activeCount} ${activeCount === 1 ? "paciente ativo" : "pacientes ativos"}`;

  function renderBody() {
    if (loading) return <LoadingState message="Carregando alunos..." />;
    if (loadError) {
      return <ErrorState message="Não foi possível carregar os alunos." onRetry={fetchAlunos} />;
    }
    if (filter === "today") {
      if (appts.status === "idle" || appts.status === "loading") {
        return <LoadingState message="Carregando a agenda..." />;
      }
      if (appts.status === "error") {
        return <ErrorState message="Não foi possível carregar a agenda." onRetry={fetchAppointments} />;
      }
    }
    if (filter === "pendings" && overviewError) {
      return <ErrorState message="Não foi possível carregar as pendências." onRetry={fetchOverview} />;
    }
    if (isArchivedView) {
      if (archivedState.status === "idle" || archivedState.status === "loading") {
        return <LoadingState message="Carregando arquivados..." />;
      }
      if (archivedState.status === "error") {
        return <ErrorState message="Não foi possível carregar os arquivados." onRetry={fetchArchived} />;
      }
    }
    if (filtered.length === 0) {
      if (query) return <p className="alunos-state">Nenhum aluno encontrado.</p>;
      const emptyTitle =
        filter === "today"
          ? "Nenhum paciente com sessão hoje"
          : filter === "pendings"
          ? "Nenhum paciente com pendência"
          : isArchivedView
          ? "Nenhum paciente arquivado"
          : "Nenhum aluno encontrado.";
      return <EmptyState title={emptyTitle} />;
    }
    return (
      <div className="alunos-grid">
        {current.map((aluno) => (
          <StudentCard
            key={aluno.id}
            aluno={aluno}
            overview={overviewMap[aluno.id]}
            archived={isArchivedView}
            onOpen={handleOpen}
            onObserve={handleObserve}
            progress={progressMap[aluno.id]}
          />
        ))}
      </div>
    );
  }

  const showCount = !loading && !loadError;

  return (
    <div className="ds-page alunos-page">
      <Navbar activePage="students" />

      <main className="ds-container ds-container--narrow alunos-main">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            {!loading && !loadError && <p className="alunos-eyebrow">{eyebrow}</p>}
            <h1 className="ds-page-header__title">Alunos</h1>
            <p className="ds-page-header__subtitle">Visualize e gerencie informações e progresso de cada aluno.</p>
          </div>
          <div className="ds-page-header__actions">
            <button
              type="button"
              className="ds-btn ds-btn--primary create-patient-bnt"
              onClick={() => setIsCreateModalOpen(true)}
            >
              <img src={addIcon} alt="" className="alunos-add-icon" />
              Cadastrar Aluno
            </button>
          </div>
        </header>

        <div className="alunos-search">
          <svg className="alunos-search-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            className="alunos-search-input"
            placeholder="Buscar aluno por nome..."
            aria-label="Buscar aluno por nome"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <div className="alunos-filters" role="group" aria-label="Filtrar pacientes">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`ds-chip${filter === f.key ? " is-active" : ""}`}
              aria-pressed={filter === f.key}
              onClick={() => changeFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {showCount && filtered.length > 0 && (
          <p className="alunos-count-label" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? "aluno" : "alunos"} em ordem alfabética
          </p>
        )}

        {renderBody()}

        <div className="alunos-pager">
          <PageTurner currentPage={page} totalPages={totalPages} onPageChange={setCurrentPage} />
        </div>
      </main>

      <CreateStudentModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSaveSuccess={handleCreated}
      />
    </div>
  );
}

export default AlunosPage;
