import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./style.css";
import patientAvatar from "../../assets/images/icon_random.png";
import SearchBar from "../../components/ui/SearchBar/Search";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner";
import Modal from "../../components/ui/Modal";
import { useToast } from "../../components/ui/Toast";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { getApiError, messageFor, isRetryable } from "../../api/client";
import {
  findOpenSession,
  finishSession,
  listSessionsByStudent,
  listStudents,
} from "../../api/sessions";
import SessionFlowHeader from "./SessionFlowHeader";
import { clearRunningFlow, flowStateOut, readFlowState } from "./flowState";
import {
  CHECK_OPEN_FAILED,
  FINISH_OPEN_FAILED,
  RESUME_FAILED,
  buildResumeState,
  canResumeSession,
} from "./resume";

const ITEMS_PER_PAGE = 6;
const LOAD_FAILED = "Não foi possível carregar os alunos.";

function SessionPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const entry = useMemo(() => readFlowState(location.state), [location.state]);
  const stay = !!(location.state && location.state.stay);

  const [searchTerm, setSearchTerm] = useState("");
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);

  const [checkingId, setCheckingId] = useState(null);
  const [checkError, setCheckError] = useState(null); // { student, isEntry }
  const [notFound, setNotFound] = useState(false);

  // { session, student, isEntry, done, busy: null|"finish"|"resume", error }
  const [open, setOpen] = useState(null);

  const alive = useRef(true);
  const entryHandled = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // ---- students ----
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    listStudents()
      .then((data) => {
        if (cancelled) return;
        const sorted = [...data].sort((a, b) =>
          String(a.name || "").localeCompare(String(b.name || ""))
        );
        setStudents(sorted);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError({ message: messageFor(err, { default: LOAD_FAILED }), retry: isRetryable(err) });
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const goBack = () => {
    if (location.key !== "default") navigate(-1);
    else navigate("/home");
  };

  // ---- continue to step 2 ----
  const proceed = useCallback(
    (student, isEntry) => {
      const same = entry.studentId === student.id;
      navigate("/SessionTitle", {
        state: flowStateOut({
          studentId: student.id,
          student,
          appointmentId: same ? entry.appointmentId : undefined,
          sessionName: same ? entry.sessionName : undefined,
        }),
        replace: !!isEntry,
      });
    },
    [entry, navigate]
  );

  // ---- open session check ----
  const checkStudent = useCallback(
    async (student, isEntry) => {
      setCheckingId(student.id);
      setCheckError(null);
      let session;
      try {
        session = findOpenSession(await listSessionsByStudent(student.id));
      } catch (err) {
        if (!alive.current) return;
        setCheckError({ student, isEntry });
        setCheckingId(null);
        return;
      }
      if (!alive.current) return;
      setCheckingId(null);
      if (session) {
        setOpen({ session, student, isEntry, done: false, busy: null, error: null });
      } else {
        proceed(student, isEntry);
      }
    },
    [proceed]
  );

  // Entry with a student in router state: check and forward automatically (unless coming back).
  useEffect(() => {
    if (loading || loadError || entryHandled.current) return;
    if (!entry.studentId || stay) return;
    entryHandled.current = true;
    const student = students.find((s) => s.id === entry.studentId);
    if (!student) {
      setNotFound(true);
      return;
    }
    checkStudent(student, true);
  }, [loading, loadError, entry, stay, students, checkStudent]);

  // ---- modal actions ----
  const closeModal = () => setOpen(null);

  const handleResume = async () => {
    const { session, student } = open;
    setOpen((o) => ({ ...o, busy: "resume", error: null }));
    try {
      const state = await buildResumeState(session, student);
      if (!alive.current) return;
      navigate("/SessionInit", { state });
    } catch (err) {
      if (!alive.current) return;
      setOpen((o) => (o ? { ...o, busy: null, error: err.message || RESUME_FAILED } : o));
    }
  };

  const handleFinish = async () => {
    const { session } = open;
    setOpen((o) => ({ ...o, busy: "finish", error: null }));
    try {
      await finishSession(session.id);
    } catch (err) {
      const e = getApiError(err);
      if (!(e.status === 409 && e.code === "SESSION_ALREADY_FINISHED")) {
        if (!alive.current) return;
        setOpen((o) => (o ? { ...o, busy: null, error: FINISH_OPEN_FAILED } : o));
        return;
      }
    }
    clearRunningFlow(session.id);
    toast.success("Sessão encerrada.");
    if (!alive.current) return;
    setOpen((o) => (o ? { ...o, busy: null, done: true, error: null } : o));
  };

  const handleRegisterEvolution = () => {
    const { session, student } = open;
    navigate(`/evolucao/sessao/${session.id}`, {
      state: { studentId: student.id, studentName: student.name, from: "session" },
    });
  };

  const handleNewSession = () => {
    const { student, isEntry } = open;
    setOpen(null);
    proceed(student, isEntry);
  };

  // ---- list ----
  const filtered = students.filter((s) =>
    String(s.name || "").toLowerCase().includes(searchTerm.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const items = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);
  const checking = !!checkingId;

  const renderModal = () => {
    if (!open) return null;
    const { session, student, done, busy, error } = open;
    const canResume = canResumeSession(session);
    const footer = done ? (
      <>
        <button type="button" className="ds-btn ds-btn--secondary" onClick={handleRegisterEvolution}>
          Registrar evolução
        </button>
        <button type="button" className="ds-btn ds-btn--primary" onClick={handleNewSession}>
          Iniciar nova sessão
        </button>
      </>
    ) : (
      <>
        <button
          type="button"
          className="ds-btn ds-btn--secondary"
          onClick={handleFinish}
          disabled={!!busy}
        >
          {busy === "finish" ? "Encerrando..." : "Encerrar agora"}
        </button>
        {canResume && (
          <button
            type="button"
            className="ds-btn ds-btn--primary"
            onClick={handleResume}
            disabled={!!busy}
          >
            {busy === "resume" ? "Retomando..." : "Retomar"}
          </button>
        )}
      </>
    );
    return (
      <Modal
        open
        onClose={closeModal}
        title="Sessão em andamento"
        size="sm"
        footer={footer}
        dismissible={!busy}
      >
        <div className="sess-modal">
          <p className="sess-modal__student">{student.name}</p>
          {done ? (
            <p className="sess-modal__text">
              A sessão foi encerrada. Registre a evolução agora ou depois, pela lista de evoluções
              pendentes.
            </p>
          ) : (
            <>
              <p className="sess-modal__text">
                {`“${session.name}” ainda não foi encerrada.`}
              </p>
              {!canResume && (
                <p className="sflow-note sflow-note--warning">
                  Esta sessão foi iniciada em outro aparelho e não pode ser retomada aqui. Encerre-a
                  para iniciar outra.
                </p>
              )}
            </>
          )}
          {error && (
            <p className="ds-field__error" role="alert">
              {error}
            </p>
          )}
        </div>
      </Modal>
    );
  };

  let body;
  if (loading) {
    body = <LoadingState message="Carregando alunos..." variant="skeleton" lines={4} />;
  } else if (loadError) {
    body = (
      <ErrorState
        message={loadError.message}
        onRetry={() => setReloadKey((k) => k + 1)}
      />
    );
  } else {
    body = (
      <>
        {notFound && (
          <ErrorState
            title="Aluno não encontrado."
            message="Escolha um aluno da lista para continuar."
            className="sess-notfound"
          />
        )}
        {checking && (
          <p className="sess-checking" role="status">
            <span className="ds-state__spinner" aria-hidden="true" />
            Verificando sessões em andamento...
          </p>
        )}
        {checkError && !checking && (
          <div className="sflow-alert" role="alert">
            <p className="sflow-alert__text">
              {CHECK_OPEN_FAILED} ({checkError.student.name})
            </p>
            <div className="sflow-alert__actions">
              <button
                type="button"
                className="ds-btn ds-btn--primary"
                onClick={() => checkStudent(checkError.student, checkError.isEntry)}
              >
                Tentar novamente
              </button>
            </div>
          </div>
        )}
        {items.length > 0 ? (
          <ul
            className={`sflow-list${checking ? " is-disabled" : ""}`}
            aria-busy={checking}
          >
            {items.map((student) => {
              const highlighted = stay && entry.studentId === student.id;
              const topic =
                student.learningTopics && student.learningTopics.length > 0
                  ? student.learningTopics[0]
                  : "Geral";
              return (
                <li key={student.id}>
                  <button
                    type="button"
                    className={`sflow-option${highlighted ? " is-selected" : ""}`}
                    disabled={checking}
                    onClick={() => checkStudent(student, false)}
                  >
                    <span className="sflow-option__media sflow-option__media--avatar">
                      <img
                        src={student.photoUrl || patientAvatar}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.src = patientAvatar;
                        }}
                      />
                    </span>
                    <span className="sflow-option__body">
                      <span className="sflow-option__title">{student.name}</span>
                      {student.age != null && (
                        <span className="sflow-option__meta">{student.age} anos</span>
                      )}
                      <span className="ds-badge">{topic}</span>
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
            })}
          </ul>
        ) : (
          <EmptyState
            title={searchTerm ? "Nenhum aluno encontrado" : "Nenhum aluno cadastrado"}
            text={
              searchTerm ? "Nenhum aluno encontrado com esse nome." : "Cadastre um aluno para iniciar uma sessão."
            }
          />
        )}

        {filtered.length > 0 && (
          <div className="sflow-pager">
            <PageTurner currentPage={page} totalPages={totalPages} onPageChange={setCurrentPage} />
          </div>
        )}
      </>
    );
  }

  return (
    <div className="ds-page sflow-page sess-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow sflow-main">
        <SessionFlowHeader
          step={1}
          title="Sessão de atendimento"
          subtitle="Selecione o paciente que realizará a sessão"
          back={{ onClick: goBack }}
        >
          <SearchBar
            searchTerm={searchTerm}
            setSearchTerm={(value) => {
              setSearchTerm(value);
              setCurrentPage(1);
            }}
            placeholder="Selecione o paciente..."
          />
        </SessionFlowHeader>

        <div className="sflow-body">{body}</div>
      </main>

      {renderModal()}
    </div>
  );
}

export default SessionPage;
