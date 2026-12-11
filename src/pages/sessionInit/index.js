// sessionInit — the session player (front F5). Contract: src/pages/session/FLOW_CONTRACT.md §2.7.
// - multiple choice -> POST /task-notebook-session/answer (timeToAnswer in ms, G-07)
// - wordBuilder / colorMatch / memoryGame -> GamePlayer + POST /activity-result once (gap-e5 §8.5)
// - printable / unknown / incomplete -> "Pular", nothing sent
// - resumes an open session (server answers + activity results) and survives a reload (localStorage flow)
// - finish -> summary -> "Registrar evolução" (F7 /evolucao/sessao/:sessionId)
import React, { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import "./style.css";
import { useNavigate, useLocation } from "react-router-dom";
import labirintoLogo from "../../assets/images/logo.png";
import { getApiError, messageFor } from "../../api/client";
import {
  answerSession,
  submitActivityResult,
  finishSession,
  listSessionsByStudent,
  getTasksByIds,
  normalizeTask,
  doneTaskIds,
} from "../../api/sessions";
import GamePlayer from "../../features/games/GamePlayer";
import { gameKindOf, validateGameContent, isGameType } from "../../features/games";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import { saveRunningFlow, loadRunningFlow, clearRunningFlow, pickStudent } from "../session/flowState";
import { formatDurationSeconds } from "../../lib/dates";

const formatTime = (totalSeconds) => {
  if (!totalSeconds || isNaN(totalSeconds)) return "00:00";
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const formattedMinutes = String(minutes).padStart(2, "0");
  const formattedSeconds = String(seconds).padStart(2, "0");
  return `${formattedMinutes}:${formattedSeconds}`;
};

const PlayIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5v14l11-7z" />
  </svg>
);

const PauseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
  </svg>
);

const ChevronLeftIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const CheckIcon = ({ size = 20 }) => (
  <svg className="sinit-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const CrossIcon = ({ size = 20 }) => (
  <svg className="sinit-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const ClockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <polyline points="12 7 12 12 15 14" />
  </svg>
);

const AudioPlayerControl = ({ audioSrc }) => {
  const audioRef = React.useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.play().catch((error) => console.error(error));
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [audioSrc]);

  if (!audioSrc) return null;

  const handleTogglePlay = () => setIsPlaying((prev) => !prev);
  const handleTimeUpdate = () => setCurrentTime(audioRef.current?.currentTime || 0);
  const handleLoadedMetadata = () => setDuration(audioRef.current?.duration || 0);
  const handleAudioEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioRef.current) audioRef.current.currentTime = 0;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="sinit-audio">
      <audio
        ref={audioRef}
        src={audioSrc}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleAudioEnded}
        preload="metadata"
      />
      <button
        type="button"
        className="sinit-audio__btn"
        onClick={handleTogglePlay}
        aria-label={isPlaying ? "Pausar" : "Reproduzir"}
      >
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </button>
      <div className="sinit-audio__track">
        <div className="sinit-audio__fill" style={{ width: `${progressPercent}%` }} />
      </div>
      <div className="sinit-audio__time">
        {formatTime(duration - currentTime)}
      </div>
    </div>
  );
};

const OptionButtons = ({ options, onSelect, selectedId, isAnswered, feedback }) => {
  return (
    <div className="sinit-options">
      {options.map((opt, index) => {
        const safeId = opt.id || opt._id || String(index);
        const isSelected = String(selectedId) === String(safeId);

        let classes = "sinit-option session-option-btn";
        if (isAnswered) {
          if (isSelected) {
            classes += feedback === true ? " sinit-option--correct" : " sinit-option--incorrect";
          } else {
            classes += " sinit-option--disabled";
          }
        } else if (isSelected) {
          classes += " sinit-option--selected";
        }

        return (
          <button
            key={safeId}
            type="button"
            className={classes}
            onClick={() => !isAnswered && onSelect(safeId)}
            disabled={isAnswered}
            aria-pressed={isSelected}
          >
            <span className="sinit-option__label">{opt.text || opt.label || "Opção"}</span>
            {isAnswered && isSelected && (feedback === true ? <CheckIcon /> : <CrossIcon />)}
          </button>
        );
      })}
    </div>
  );
};

const ActivityImage = ({ src }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="sinit-activity-image"
        aria-label="Ampliar imagem"
        onClick={() => setOpen(true)}
      >
        <img src={src} alt="Atividade" className="sinit-activity-image__img" />
        <span className="sinit-zoom-badge" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            <line x1="11" y1="8" x2="11" y2="14"></line>
            <line x1="8" y1="11" x2="14" y2="11"></line>
          </svg>
        </span>
      </button>

      {open && createPortal(
        <div
          className="sinit-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Imagem ampliada"
          onClick={() => setOpen(false)}
        >
          <div className="sinit-lightbox__box" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ds-btn ds-btn--secondary ds-btn--icon sinit-lightbox__close"
              aria-label="Fechar"
              onClick={() => setOpen(false)}
            >
              <ChevronLeftIcon />
            </button>

            <img
              src={src}
              alt="Atividade ampliada"
              className="sinit-lightbox__img"
            />
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

const MixedActivity = (props) => {
  const { imageSrc, question, audioSrc, ...rest } = props;
  return (
    <>
      {imageSrc && <ActivityImage src={imageSrc} />}
      {audioSrc && <AudioPlayerControl audioSrc={audioSrc} />}
      <h2 className="sinit-question">{question}</h2>
      <OptionButtons {...rest} />
    </>
  );
};

const VisualActivity = (props) => {
  const { imageSrc, question, ...rest } = props;
  return (
    <>
      {imageSrc && <ActivityImage src={imageSrc} />}
      <h2 className="sinit-question">{question}</h2>
      <OptionButtons {...rest} />
    </>
  );
};

const AudioActivity = (props) => {
  const { question, audioSrc, ...rest } = props;
  return (
    <>
      <h2 className="sinit-question">{question}</h2>
      {audioSrc && <AudioPlayerControl audioSrc={audioSrc} />}
      <OptionButtons {...rest} />
    </>
  );
};

const ConstructionActivity = (props) => {
  const { question, ...rest } = props;
  return (
    <>
      <h2 className="sinit-question">{question}</h2>
      <OptionButtons {...rest} />
    </>
  );
};

// ---- copy (gap-e5 §8.5, M:src/features/sessions/player/GameStep.tsx) ----
const RESULT_NETWORK = "Não foi possível confirmar o resultado. Tente reenviar quando a conexão voltar.";
const RESULT_GENERIC = "Não foi possível registrar o resultado. Tente reenviar.";
const NOT_IN_NOTEBOOK = "Esta atividade não faz parte do caderno da sessão.";
const TASK_GONE = "Esta atividade não está mais disponível.";
const RESULT_SESSION_FINISHED = "A sessão já foi encerrada; o resultado não foi registrado.";
const ANSWER_SESSION_FINISHED = "A sessão já foi encerrada; a resposta não foi registrada.";
const ANSWER_FAILED = "Não foi possível registrar a resposta. Tente reenviar.";
const ANSWER_NETWORK = "Não foi possível confirmar a resposta. Tente reenviar quando a conexão voltar.";
const REJECTED_CODES = new Set([
  "TASK_NOT_IN_NOTEBOOK",
  "USE_ANSWER_ROUTE",
  "PRINTABLE_NOT_PLAYABLE",
  "TASK_NOT_FOUND",
  "NOTEBOOK_NOT_FOUND",
  "STUDENT_NOT_FOUND",
]);
const LOAD_FAILED = "Não foi possível carregar as atividades.";
const RESUME_FAILED = "Não foi possível retomar a sessão agora.";
const FINISH_NETWORK = "Não foi possível confirmar o encerramento. Verifique a conexão e tente novamente.";
const FINISH_FAILED = "Não foi possível encerrar a sessão. Tente novamente.";

/** "quiz" | "game" | "unavailable" (printable, unknown type or incomplete game content). */
function stepKindOf(task) {
  const kind = gameKindOf(task);
  if (kind === "quiz") return "quiz";
  if (isGameType(kind)) return validateGameContent(task) === null ? "game" : "unavailable";
  return "unavailable";
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

/** "3 jogos · 2 concluídos · 1 sem erro" (same wording as the session report). */
export function formatGamesSummary(results) {
  const total = results.length;
  const completed = results.filter((r) => r.completed).length;
  const correct = results.filter((r) => r.correct).length;
  return `${plural(total, "jogo", "jogos")} · ${plural(completed, "concluído", "concluídos")} · ${correct} sem erro`;
}

const SpinnerIcon = () => (
  <svg className="sinit-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
    <path d="M12 3a9 9 0 1 0 9 9" />
  </svg>
);

const IDLE_STEP = { status: "idle", message: null, retry: null };

function SessionInitPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const confirm = useConfirm();

  const [boot, setBoot] = useState({ status: "loading", message: null });
  const [flow, setFlow] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [index, setIndex] = useState(0);
  const [startedAtMs, setStartedAtMs] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  // multiple choice step
  const [selectedAlternativeId, setSelectedAlternativeId] = useState(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [answerFeedback, setAnswerFeedback] = useState(null);
  const questionStartRef = useRef(Date.now());
  // step status (answer or game result): idle | sending | ok | note | rejected | failed | sessionFinished | playing
  const [step, setStep] = useState(IDLE_STEP);
  const reportedRef = useRef(null);

  // session totals
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [gameResults, setGameResults] = useState([]);

  // end of session: playing | finishing | finished
  const [phase, setPhase] = useState("playing");
  const [finishError, setFinishError] = useState(null);

  const [isBnW, setIsBnW] = useState(() => localStorage.getItem("sessionBnW") === "1");
  useEffect(() => {
    localStorage.setItem("sessionBnW", isBnW ? "1" : "0");
  }, [isBnW]);

  // ---- load: tasks + server progress (resume / reload) ----
  const loadSeq = useRef(0);
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    const alive = () => seq === loadSeq.current;
    setBoot({ status: "loading", message: null });

    const st = location.state && typeof location.state === "object" ? location.state : {};
    let src = null;
    if (st.sessionId) src = st;
    else {
      const stored = loadRunningFlow();
      if (stored) src = { ...stored, resume: true };
    }
    if (!src) {
      setBoot({ status: "none", message: null });
      return;
    }

    const studentId = src.studentId || (src.student && src.student.id) || null;
    const nextFlow = {
      sessionId: src.sessionId,
      studentId,
      student: pickStudent(src.student),
      sessionName: src.sessionName || "",
      appointmentId: src.appointmentId || null,
      content: src.content || null,
    };

    let list = Array.isArray(src.tasks) && src.tasks.length ? src.tasks : src.task ? [src.task] : null;
    const ids = Array.isArray(src.taskIds) && src.taskIds.length
      ? src.taskIds
      : (list || []).map((t) => t.id || t._id).filter(Boolean);
    try {
      list = list ? list.map(normalizeTask) : await getTasksByIds(ids);
    } catch (e) {
      if (alive()) setBoot({ status: "error", message: LOAD_FAILED });
      return;
    }

    let server = null;
    if (studentId) {
      try {
        const sessions = await listSessionsByStudent(studentId);
        server = sessions.find((s) => s.id === src.sessionId) || null;
      } catch (e) {
        if (src.resume) {
          if (alive()) setBoot({ status: "error", message: RESUME_FAILED });
          return;
        }
      }
    }
    if (!alive()) return;

    setFlow({ ...nextFlow, sessionName: nextFlow.sessionName || (server && server.name) || "" });
    if (server && server.finishedAt) {
      clearRunningFlow(src.sessionId);
      setBoot({ status: "finishedAlready", message: null });
      return;
    }

    const done = doneTaskIds(server);
    const first = list.findIndex((t) => !done.has(t.id));
    const answers = (server && server.answers) || [];
    setTasks(list);
    setIndex(first === -1 ? list.length : first);
    setAnsweredCount(answers.length);
    setCorrectAnswers(answers.filter((a) => a.isCorrect).length);
    setGameResults(((server && server.activityResults) || []).map((r) => ({ completed: !!r.completed, correct: !!r.correct })));
    const started = server && server.startedAt ? Date.parse(server.startedAt) : NaN;
    setStartedAtMs(Number.isFinite(started) ? started : Date.now());
    setPhase("playing");
    saveRunningFlow({ ...nextFlow, sessionName: nextFlow.sessionName || (server && server.name) || "", taskIds: list.map((t) => t.id) });
    setBoot({ status: "ready", message: null });
  }, [location.state]);

  useEffect(() => {
    load();
  }, [load]);

  // ---- timer (elapsed since the session started on the server) ----
  useEffect(() => {
    if (boot.status !== "ready" || phase === "finished") return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [boot.status, phase]);
  const sessionTimeElapsed = Math.max(0, Math.floor((now - startedAtMs) / 1000));

  // ---- per-step reset ----
  const currentActivity = tasks[index];
  const stepKind = currentActivity ? stepKindOf(currentActivity) : null;
  useEffect(() => {
    setSelectedAlternativeId(null);
    setIsAnswered(false);
    setAnswerFeedback(null);
    setStep(IDLE_STEP);
    reportedRef.current = null;
    questionStartRef.current = Date.now();
  }, [index, tasks]);

  const isLastActivity = index >= tasks.length - 1;
  const sessionId = flow && flow.sessionId;

  // ---- multiple choice ----
  const handleOptionSelect = (alternativeId) => {
    if (isAnswered) return;
    setSelectedAlternativeId(alternativeId);
  };

  const sendAnswer = async (payload, localCorrect) => {
    setStep({ status: "sending", message: null, retry: null });
    try {
      const data = await answerSession(payload);
      let correct = localCorrect;
      if (correct === null) {
        const mine = ((data && data.answers) || []).filter((a) => a.taskId === payload.taskId);
        correct = mine.length ? !!mine[mine.length - 1].isCorrect : false;
        setAnswerFeedback(correct);
      }
      setAnsweredCount((n) => n + 1);
      if (correct) setCorrectAnswers((n) => n + 1);
      setStep({ status: "ok", message: null, retry: null });
    } catch (err) {
      const e = getApiError(err);
      if (e.code === "TASK_ALREADY_ANSWERED") {
        setStep({ status: "ok", message: null, retry: null });
      } else if (e.code === "SESSION_ALREADY_FINISHED") {
        setStep({ status: "sessionFinished", message: ANSWER_SESSION_FINISHED, retry: null });
      } else if (e.code === "TASK_NOT_IN_NOTEBOOK") {
        // Neutral: the player is not blocked (gap-e1-3 §2.5).
        setStep({ status: "note", message: NOT_IN_NOTEBOOK, retry: null });
      } else if (e.status === 403 || REJECTED_CODES.has(e.code) || e.code === "USE_ACTIVITY_RESULT_ROUTE") {
        setStep({
          status: "rejected",
          message: e.status === 404 ? TASK_GONE : messageFor(err, { default: ANSWER_FAILED }),
          retry: null,
        });
      } else {
        setStep({
          status: "failed",
          message: e.isNetwork || e.isTimeout ? ANSWER_NETWORK : ANSWER_FAILED,
          retry: () => sendAnswer(payload, localCorrect),
        });
      }
    }
  };

  const handleConfirmAnswer = () => {
    if (!selectedAlternativeId || isAnswered || !currentActivity) return;
    const timeToAnswerMs = Math.max(0, Date.now() - questionStartRef.current);
    const alt = (currentActivity.alternatives || []).find(
      (a) => String(a.id) === String(selectedAlternativeId)
    );
    const localCorrect = alt && typeof alt.isCorrect === "boolean" ? alt.isCorrect : null;
    setIsAnswered(true);
    if (localCorrect !== null) setAnswerFeedback(localCorrect);
    sendAnswer(
      { sessionId, taskId: currentActivity.id, selectedAlternativeId, timeToAnswerMs },
      localCorrect
    );
  };

  // ---- games ----
  const submitGame = async (body) => {
    setStep({ status: "sending", message: null, retry: null });
    const registered = () => {
      setGameResults((list) => [...list, { completed: body.completed, correct: body.correct }]);
      setStep({ status: "ok", message: null, retry: null });
    };
    try {
      await submitActivityResult(body);
      registered();
    } catch (err) {
      const e = getApiError(err);
      if (e.code === "RESULT_ALREADY_EXISTS") return registered();
      if (e.code === "SESSION_ALREADY_FINISHED") {
        return setStep({ status: "sessionFinished", message: RESULT_SESSION_FINISHED, retry: null });
      }
      if (e.status === 403 || REJECTED_CODES.has(e.code)) {
        return setStep({
          status: "rejected",
          message: e.code === "TASK_NOT_IN_NOTEBOOK" ? NOT_IN_NOTEBOOK : e.status === 404 ? TASK_GONE : messageFor(err),
          retry: null,
        });
      }
      setStep({
        status: "failed",
        message: e.isNetwork || e.isTimeout ? RESULT_NETWORK : RESULT_GENERIC,
        retry: () => submitGame(body),
      });
    }
  };

  const handleGameFinish = (result) => {
    if (!currentActivity || reportedRef.current === currentActivity.id || !result || !result.completed) return;
    reportedRef.current = currentActivity.id;
    submitGame({ sessionId, taskId: currentActivity.id, ...result });
  };

  // ---- navigation / end ----
  const finished = () => {
    clearRunningFlow(sessionId);
    setPhase("finished");
  };

  const handleFinish = async () => {
    if (!sessionId) return;
    setPhase("finishing");
    setFinishError(null);
    try {
      await finishSession(sessionId);
      finished();
    } catch (err) {
      const e = getApiError(err);
      if (e.code === "SESSION_ALREADY_FINISHED") return finished();
      if ((e.isNetwork || e.isTimeout) && flow.studentId) {
        try {
          const s = (await listSessionsByStudent(flow.studentId)).find((x) => x.id === sessionId);
          if (s && s.finishedAt) return finished();
        } catch (e2) {
          /* keep the error below */
        }
      }
      setFinishError(e.isNetwork || e.isTimeout ? FINISH_NETWORK : FINISH_FAILED);
    }
  };

  const handleNextOrFinish = () => {
    if (isLastActivity) handleFinish();
    else setIndex((i) => i + 1);
  };

  const handleBack = async () => {
    if (boot.status === "ready" && phase === "playing") {
      const ok = await confirm({
        title: "Sair da sessão?",
        message: "A sessão continua em andamento. Para retomá-la, escolha o aluno novamente em Iniciar sessão.",
        confirmLabel: "Sair",
        cancelLabel: "Continuar sessão",
      });
      if (!ok) return;
    }
    if (location.key !== "default") navigate(-1);
    else navigate("/home");
  };

  const goToEvolution = () => {
    navigate(`/evolucao/sessao/${sessionId}`, {
      replace: true,
      state: {
        studentId: flow && flow.studentId,
        studentName: flow && flow.student ? flow.student.name : undefined,
        from: "session",
      },
    });
  };

  // ---- rendering ----
  const renderQuiz = () => {
    const options = currentActivity.alternatives || currentActivity.options || [];
    const activityKey = `${index}-${currentActivity.id}`;
    const activityProps = {
      question: currentActivity.prompt || currentActivity.question || "Selecione:",
      options,
      imageSrc: currentActivity.imageFile,
      audioSrc: currentActivity.audioFile,
      onSelect: handleOptionSelect,
      selectedId: selectedAlternativeId,
      isAnswered,
      feedback: answerFeedback,
    };
    if (activityProps.imageSrc && activityProps.audioSrc) return <MixedActivity key={activityKey} {...activityProps} />;
    if (activityProps.imageSrc) return <VisualActivity key={activityKey} {...activityProps} />;
    if (activityProps.audioSrc) return <AudioActivity key={activityKey} {...activityProps} />;
    return <ConstructionActivity key={activityKey} {...activityProps} />;
  };

  const nextLabel = isLastActivity ? "Encerrar Sessão" : "Próxima";
  const btn = (primary) => `ds-btn ds-btn--lg ${primary ? "ds-btn--primary" : "ds-btn--secondary"} sinit-actions__btn`;

  const renderActions = () => {
    if (step.status === "sessionFinished") {
      return (
        <button type="button" className={btn(true)} onClick={finished}>
          Ir para o encerramento
        </button>
      );
    }
    if (step.status === "failed") {
      return (
        <button type="button" className={btn(true)} onClick={() => step.retry && step.retry()}>
          Tentar reenviar
        </button>
      );
    }
    if (stepKind === "quiz") {
      const canAdvance = isAnswered && ["ok", "note", "rejected"].includes(step.status);
      return (
        <>
          <button
            type="button"
            onClick={handleConfirmAnswer}
            className={btn(!isAnswered)}
            disabled={!selectedAlternativeId || isAnswered}
          >
            Confirmar Resposta
          </button>
          <button type="button" onClick={handleNextOrFinish} className={btn(canAdvance)} disabled={!canAdvance}>
            {step.status === "sending" ? "Enviando..." : nextLabel}
          </button>
        </>
      );
    }
    if (stepKind === "game") {
      const canAdvance = step.status === "ok" || step.status === "rejected";
      return (
        <button type="button" onClick={handleNextOrFinish} className={btn(canAdvance)} disabled={!canAdvance}>
          {step.status === "sending" ? "Enviando..." : nextLabel}
        </button>
      );
    }
    return (
      <button type="button" onClick={handleNextOrFinish} className={btn(true)}>
        {isLastActivity ? "Pular e encerrar" : "Pular"}
      </button>
    );
  };

  const renderStatus = () => {
    if (stepKind === "quiz") {
      return (
        <>
          {answerFeedback === true && (
            <span className="sinit-feedback__ok"><CheckIcon size={18} />Resposta correta!</span>
          )}
          {answerFeedback === false && (
            <span className="sinit-feedback__bad"><CrossIcon size={18} />Resposta incorreta</span>
          )}
          {step.message && <span className="sinit-feedback__note">{step.message}</span>}
        </>
      );
    }
    if (stepKind === "game") {
      if (step.status === "sending") {
        return <span className="sinit-feedback__note"><SpinnerIcon />Enviando o resultado...</span>;
      }
      if (step.status === "ok") {
        return <span className="sinit-feedback__ok"><CheckIcon size={18} />Resultado registrado</span>;
      }
      return step.message ? <span className="sinit-feedback__note">{step.message}</span> : null;
    }
    return null;
  };

  const totalActivities = tasks.length;
  const doneCount = answeredCount + gameResults.length;
  const accuracyLabel = answeredCount > 0 ? `${Math.round((correctAnswers / answeredCount) * 100)}%` : "—";
  const studentName = flow && flow.student ? flow.student.name : "";

  const renderBody = () => {
    if (boot.status === "loading") {
      return <LoadingState message="Carregando atividades..." />;
    }
    if (boot.status === "error") {
      return (
        <ErrorState
          message={boot.message}
          onRetry={load}
          secondaryAction={{ label: "Voltar", onClick: () => navigate(-1) }}
        />
      );
    }
    if (boot.status === "none") {
      return (
        <div className="ds-empty sinit-state">
          <h2 className="ds-empty__title">Nenhuma sessão em andamento</h2>
          <p className="ds-empty__text">Escolha o aluno para iniciar uma sessão ou retomar a que ficou aberta.</p>
          <div className="ds-empty__actions">
            <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" onClick={() => navigate("/Session", { replace: true })}>
              Iniciar sessão
            </button>
          </div>
        </div>
      );
    }
    if (boot.status === "finishedAlready") {
      return (
        <div className="ds-empty sinit-state">
          <h2 className="ds-empty__title">Esta sessão já foi encerrada</h2>
          <p className="ds-empty__text">Registre a evolução da sessão ou volte ao início.</p>
          <div className="ds-empty__actions">
            <button type="button" className="ds-btn ds-btn--secondary" onClick={() => navigate("/home", { replace: true })}>
              Ir para o início
            </button>
            <button type="button" className="ds-btn ds-btn--primary" onClick={goToEvolution}>
              Registrar evolução
            </button>
          </div>
        </div>
      );
    }
    if (!currentActivity) {
      return (
        <div className="ds-empty sinit-state">
          <h2 className="ds-empty__title">Não há atividades pendentes nesta sessão</h2>
          <p className="ds-empty__text">Todas as atividades já foram respondidas. Encerre a sessão para registrar a evolução.</p>
          <div className="ds-empty__actions">
            <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" onClick={handleFinish}>
              Encerrar sessão
            </button>
          </div>
        </div>
      );
    }
    return (
      <>
        {stepKind === "quiz" ? (
          renderQuiz()
        ) : (
          <GamePlayer
            key={`${index}-${currentActivity.id}`}
            task={currentActivity}
            onFinish={handleGameFinish}
            monochrome={isBnW}
          />
        )}
        <p className="sinit-feedback" role="status" aria-live="polite">
          {renderStatus()}
        </p>
        <div className="sinit-actions">{renderActions()}</div>
      </>
    );
  };

  return (
    <div className={`ds-page sinit-page${isBnW ? " sinit-bw" : ""}`}>
      <header className="sinit-header">
        <button
          type="button"
          onClick={handleBack}
          className="ds-btn ds-btn--secondary ds-btn--icon sinit-header__back"
          aria-label="Voltar"
        >
          <ChevronLeftIcon />
        </button>
        <img src={labirintoLogo} alt="Logo" className="sinit-header__logo" />
        <button
          type="button"
          className="ds-btn ds-btn--secondary sinit-header__toggle"
          onClick={() => setIsBnW((prev) => !prev)}
          aria-pressed={isBnW}
        >
          {isBnW ? "Modo normal" : "Preto e branco"}
        </button>
      </header>

      <main className="sinit-main">
        <div className="sinit-card">
          {boot.status === "ready" && totalActivities > 0 && (
            <div className="sinit-topbar">
              <div className="sinit-progress">
                <span className="sinit-progress__label">
                  Atividade {Math.min(index + 1, totalActivities)} de {totalActivities}
                </span>
                <div
                  className="sinit-progress__track"
                  role="progressbar"
                  aria-label="Progresso da sessão"
                  aria-valuemin={0}
                  aria-valuemax={totalActivities}
                  aria-valuenow={Math.min(index + 1, totalActivities)}
                >
                  <div
                    className="sinit-progress__fill"
                    style={{ width: `${(Math.min(index + 1, totalActivities) / totalActivities) * 100}%` }}
                  />
                </div>
              </div>
              <div className="sinit-timer">
                <ClockIcon />
                <span>{formatTime(sessionTimeElapsed)}</span>
              </div>
            </div>
          )}

          {renderBody()}
        </div>
      </main>

      {phase === "finishing" && (
        <div className="ds-modal-overlay sinit-obs-overlay">
          <div className="ds-modal ds-modal--sm sinit-obs" role="dialog" aria-modal="true" aria-labelledby="sinit-fin-title">
            <div className="ds-modal__header">
              <h2 id="sinit-fin-title" className="ds-modal__title">Encerramento da Sessão</h2>
            </div>
            <div className="ds-modal__body">
              {finishError ? (
                <p className="sinit-obs__error" role="alert">{finishError}</p>
              ) : (
                <p className="sinit-obs__subtitle" role="status"><SpinnerIcon /> Encerrando a sessão...</p>
              )}
            </div>
            {finishError && (
              <div className="ds-modal__footer">
                <button type="button" className="ds-btn ds-btn--secondary" onClick={() => { setFinishError(null); setPhase("playing"); }}>
                  Voltar à sessão
                </button>
                <button type="button" className="ds-btn ds-btn--primary" onClick={handleFinish}>
                  Tentar novamente
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {phase === "finished" && (
        <div className="ds-modal-overlay sinit-obs-overlay">
          <div className="ds-modal sinit-obs" role="dialog" aria-modal="true" aria-labelledby="sinit-obs-title">
            <div className="ds-modal__header">
              <div>
                <h2 id="sinit-obs-title" className="ds-modal__title">Sessão encerrada</h2>
                <p className="sinit-obs__subtitle">
                  {studentName ? `${studentName} · ` : ""}
                  {flow && flow.sessionName}
                </p>
              </div>
            </div>
            <div className="ds-modal__body">
              <section className="sinit-obs__summary">
                <h3 className="sinit-obs__summary-title">Resumo de Desempenho da Sessão</h3>
                <div className="sinit-obs__stats">
                  <div className="sinit-obs__stat">
                    <span className="sinit-obs__stat-label">Tempo Total</span>
                    <strong className="sinit-obs__stat-value">{formatDurationSeconds(sessionTimeElapsed)}</strong>
                  </div>
                  <div className="sinit-obs__stat">
                    <span className="sinit-obs__stat-label">Taxa de acerto</span>
                    <strong className="sinit-obs__stat-value">{accuracyLabel}</strong>
                  </div>
                  <div className="sinit-obs__stat">
                    <span className="sinit-obs__stat-label">Atividades realizadas</span>
                    <strong className="sinit-obs__stat-value">
                      {doneCount} de {totalActivities}
                    </strong>
                  </div>
                </div>
                {gameResults.length > 0 && (
                  <p className="sinit-obs__games">
                    <strong>Jogos:</strong> {formatGamesSummary(gameResults)}
                  </p>
                )}
              </section>
              <p className="sinit-obs__hint">
                Registre a evolução da sessão: o registro descritivo fica no prontuário e também como observação da sessão.
                {flow && flow.appointmentId ? " O atendimento vinculado foi marcado como concluído." : ""}
              </p>
            </div>
            <div className="ds-modal__footer">
              <button type="button" className="ds-btn ds-btn--secondary" onClick={() => navigate("/home", { replace: true })}>
                Registrar depois
              </button>
              <button type="button" className="ds-btn ds-btn--primary" onClick={goToEvolution}>
                Registrar evolução
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SessionInitPage;
