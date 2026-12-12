// /ReportPacient — sessions and overall performance of one student.
// F8 fixes: calls through src/api/client; student resolved from GET /student/?status=ALL (shared and
// archived students included, gap-e5 §2 B-1); no debug logging; search by session name, date or status
// (it used to match only the id/date); answer time read as milliseconds (timeToAnswerMs, else
// timeToAnswer — ms since 2026-10-09, gap-e5 B-7); no alert().
import React, { useState, useEffect, useMemo } from "react";
import "./styles.css";
import { useNavigate, useLocation } from "react-router-dom";

import PageTurner from "../../components/ui/PageTurner/index.js";
import patientAvatar from "../../assets/images/icon_random.png";
import iconSeta from "../../assets/images/seta_icon.png";
import iconSession from "../../assets/images/icon_profile.png";
import SearchBar from "../../components/ui/SearchBar/Search";
import Navbar from "../../components/ui/NavBar/index.js";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { ErrorState, EmptyState } from "../../components/ui/StateBlocks";
import { messageFor } from "../../api/client";
import { listStudents, listStudentSessions } from "../../api/reports";
import { formatDate } from "../../lib/dates";

const STATUS_LABELS = { IN_PROGRESS: "Em andamento", FINISHED: "Finalizada" };

const statusLabel = (session) => STATUS_LABELS[session.status] || (session.finishedAt ? "Finalizada" : "Em andamento");

const formatSecondsToMinutes = (seconds) => {
  if (!seconds) return "0 min";
  return `${Math.floor(seconds / 60)} min`;
};

const normalize = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Answer time in ms: timeToAnswerMs (delivery 5) or timeToAnswer (ms since 2026-10-09). */
const answerMs = (ans) => {
  const v = ans.timeToAnswerMs !== undefined && ans.timeToAnswerMs !== null ? ans.timeToAnswerMs : ans.timeToAnswer;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

function computeMetrics(sessionsList) {
  let totalCorrect = 0;
  let totalQuestions = 0;
  let totalTimeSeconds = 0;
  let finishedCount = 0;
  let timedAnswers = 0;
  let totalAnswerMs = 0;

  sessionsList.forEach((session) => {
    if (session.finishedAt && session.startedAt) {
      totalTimeSeconds += (new Date(session.finishedAt) - new Date(session.startedAt)) / 1000;
      finishedCount++;
    }
    (session.answers || []).forEach((ans) => {
      totalQuestions++;
      if (ans.isCorrect) totalCorrect++;
      const ms = answerMs(ans);
      if (ms !== null) {
        totalAnswerMs += ms;
        timedAnswers++;
      }
    });
  });

  return {
    accuracy: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
    avgSessionTime: finishedCount > 0 ? totalTimeSeconds / finishedCount : 0,
    avgSecondsPerAnswer: timedAnswers > 0 ? totalAnswerMs / timedAnswers / 1000 : null,
  };
}

function ReportPacient() {
  const navigate = useNavigate();
  const location = useLocation();
  const { patientId } = location.state || {};

  const [searchTerm, setSearchTerm] = useState("");
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [errorMessage, setErrorMessage] = useState("");
  const [reload, setReload] = useState(0);
  const [student, setStudent] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 3;

  useEffect(() => {
    if (!patientId) return undefined;
    let cancelled = false;
    setStatus("loading");

    (async () => {
      try {
        const [students, sessionsData] = await Promise.all([
          listStudents({ status: "ALL" }).catch(() => []),
          listStudentSessions(patientId),
        ]);
        if (cancelled) return;
        const found = students.find((s) => String(s.id) === String(patientId));
        setStudent(
          found
            ? {
                name: found.name,
                age: found.age,
                level: (found.learningTopics && found.learningTopics[0]) || "Geral",
                photoUrl: found.photoUrl || "",
                archived: found.status === "ARCHIVED",
              }
            : { name: "Aluno", age: "", level: "", photoUrl: "" }
        );
        const sorted = [...sessionsData].sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
        setSessions(sorted);
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(
          messageFor(err, {
            STUDENT_NOT_FOUND: "Aluno não encontrado.",
            default: "Não foi possível carregar as sessões do aluno.",
          })
        );
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [patientId, reload]);

  const metrics = useMemo(() => computeMetrics(sessions), [sessions]);

  const handleSessionClick = (session) => {
    const idToSend = session.sessionId || session.id;
    if (!idToSend) return;
    navigate("/ReportSession", { state: { sessionId: idToSend } });
  };

  const filteredSessions = useMemo(() => {
    const q = normalize(searchTerm.trim());
    if (!q) return sessions;
    return sessions.filter((s) =>
      [s.name, formatDate(s.startedAt), statusLabel(s)].some((field) => normalize(field).includes(q))
    );
  }, [sessions, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentSessions = filteredSessions.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredSessions.length / itemsPerPage);

  const changePage = (pageNumber) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) setCurrentPage(pageNumber);
  };

  if (!patientId) {
    return (
      <div className="ds-page rp-page">
        <Navbar activePage="reports" />
        <main className="ds-container">
          <EmptyState
            title="Aluno não informado"
            text="Abra este relatório a partir da ficha ou da lista de alunos."
            actions={
              <button type="button" className="ds-btn ds-btn--primary" onClick={() => navigate("/MainReport")}>
                Ir para relatórios
              </button>
            }
          />
        </main>
      </div>
    );
  }

  const loading = status === "loading";

  return (
    <div className="ds-page rp-page">
      <Navbar activePage="reports" />

      <main className="ds-container">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={() => navigate(-1)}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <div className="rp-student">
              <img
                src={(student && student.photoUrl) || patientAvatar}
                alt=""
                className="rp-avatar"
                onError={(e) => { e.currentTarget.src = patientAvatar; }}
              />
              <div className="rp-student__text">
                {loading || !student ? (
                  <h1 className="ds-page-header__title">Carregando...</h1>
                ) : (
                  <>
                    <h1 className="ds-page-header__title">{student.name}</h1>
                    <p className="ds-page-header__subtitle rp-student__meta">
                      {student.age !== "" && student.age !== undefined && <span>{student.age} anos</span>}
                      {student.level && <span className="ds-badge">{student.level}</span>}
                      {student.archived && <span className="ds-badge ds-badge--neutral">Arquivado</span>}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="ds-page-header__actions">
            <SearchBar
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              placeholder="Pesquisar sessão (nome ou data)..."
            />
          </div>
        </header>

        {status === "error" ? (
          <ErrorState message={errorMessage} onRetry={() => setReload((n) => n + 1)} />
        ) : (
          <div className="ds-split">
            <section className="ds-card rp-sessions">
              <div className="ds-card__header">
                <h2 className="ds-card__title">Sessões de atendimentos</h2>
              </div>

              {loading ? (
                <p className="rp-empty" role="status">Carregando histórico...</p>
              ) : currentSessions.length > 0 ? (
                <div className="rp-sessions__list">
                  {currentSessions.map((session, index) => (
                    <button
                      type="button"
                      key={session.sessionId || session.id || index}
                      className="rp-session"
                      onClick={() => handleSessionClick(session)}
                    >
                      <span className="rp-session__icon">
                        <img src={iconSession} alt="" className="rp-session__icon-img" />
                      </span>
                      <span className="rp-session__info">
                        <span className="rp-session__title">{session.name || "Sessão realizada"}</span>
                        <span className="rp-session__meta">
                          {formatDate(session.startedAt) || "Data desconhecida"} - {statusLabel(session)}
                        </span>
                      </span>
                      <img src={iconSeta} alt="" className="rp-session__arrow" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="rp-empty">
                  {searchTerm.trim()
                    ? "Nenhuma sessão encontrada para esta busca."
                    : "Nenhuma sessão encontrada para este aluno."}
                </p>
              )}

              {!loading && filteredSessions.length > 0 && (
                <PageTurner currentPage={currentPage} totalPages={totalPages} onPageChange={changePage} />
              )}
            </section>

            <aside className="ds-card rp-metrics">
              <div className="ds-card__header">
                <h2 className="ds-card__title">Desempenho Geral</h2>
              </div>
              <div className="rp-metrics__grid">
                <div className="rp-metric">
                  <span className="rp-metric__label">Tempo Médio Sessão</span>
                  <div className="rp-metric__value">{formatSecondsToMinutes(metrics.avgSessionTime)}</div>
                  <span className="rp-metric__sub">(Duração)</span>
                </div>
                <div className="rp-metric">
                  <span className="rp-metric__label">Porcentagem de acertos</span>
                  <div className={`rp-metric__value ${metrics.accuracy > 70 ? "rp-metric__value--good" : "rp-metric__value--warn"}`}>
                    {metrics.accuracy}%
                  </div>
                  <span className="rp-metric__sub">(Precisão Geral)</span>
                </div>
                <div className="rp-metric">
                  <span className="rp-metric__label">Tempo por Resposta</span>
                  <div className="rp-metric__value">
                    {metrics.avgSecondsPerAnswer === null ? "—" : `${Math.round(metrics.avgSecondsPerAnswer)} seg`}
                  </div>
                  <span className="rp-metric__sub">(Média de raciocínio)</span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

export default ReportPacient;
