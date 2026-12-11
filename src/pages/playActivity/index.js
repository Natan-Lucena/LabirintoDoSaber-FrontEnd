import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import { LoadingState, ErrorState, EmptyState } from "../../components/ui/StateBlocks";
import { getTask } from "../../api/tasks";
import { getApiError } from "../../api/client";
import GamePlayer from "../../features/games/GamePlayer";
import { isPlayableTask, isPrintableTask } from "../../features/activities/taskUtils";
import { taskDisplayTitle } from "../../features/activities/taskTitle";

// Practice outside a session: nothing is sent to the API.
export default function PlayActivityPage() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: "loading", task: null });
  const [attempt, setAttempt] = useState(0); // remount key for "Jogar de novo"
  const [result, setResult] = useState(null);
  const finishedRef = useRef(false);

  const load = useCallback(() => {
    let cancelled = false;
    setState({ status: "loading", task: null });
    setResult(null);
    finishedRef.current = false;
    getTask(taskId)
      .then((task) => {
        if (!cancelled) setState({ status: "ready", task });
      })
      .catch((err) => {
        if (cancelled) return;
        const { status, code } = getApiError(err);
        setState({ status: status === 404 || code === "TASK_NOT_FOUND" ? "notfound" : "error", task: null });
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  useEffect(() => load(), [load]);

  const toDetail = () => navigate("/activityDetails", { state: { activityId: taskId } });
  const toList = () => navigate("/activitiesMain");

  const handleFinish = useCallback((res) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setResult(res || { completed: true, correct: false });
  }, []);

  const playAgain = () => {
    finishedRef.current = false;
    setResult(null);
    setAttempt((n) => n + 1);
  };

  const { status, task } = state;
  const backBtn = (label, onClick, primary = true) => (
    <button type="button" className={`ds-btn ${primary ? "ds-btn--primary" : "ds-btn--secondary"}`} onClick={onClick}>
      {label}
    </button>
  );

  let body;
  if (status === "loading") {
    body = <LoadingState message="Carregando atividade" />;
  } else if (status === "notfound") {
    body = <EmptyState title="Atividade não encontrada." actions={backBtn("Voltar", toList)} />;
  } else if (status === "error") {
    body = <ErrorState message="Não foi possível carregar a atividade." onRetry={load} />;
  } else if (isPrintableTask(task)) {
    body = (
      <EmptyState
        title="Atividades imprimíveis não são jogadas."
        actions={backBtn("Imprimir", () => navigate(`/atividades/${encodeURIComponent(taskId)}/imprimir`))}
      />
    );
  } else if (!isPlayableTask(task)) {
    body = <EmptyState title="Tipo de atividade indisponível" actions={backBtn("Voltar", toDetail)} />;
  } else if (result) {
    const correct = result.correct ? 1 : 0;
    body = (
      <section className="ds-card pla-end" aria-live="polite">
        <h2 className="pla-end__title">Você acertou {correct} de 1 na primeira tentativa.</h2>
        <p className="pla-end__note">Esta atividade não registra resultado.</p>
        <div className="pla-end__actions">
          {backBtn("Jogar de novo", playAgain)}
          {backBtn("Voltar para a atividade", toDetail, false)}
        </div>
      </section>
    );
  } else {
    body = <GamePlayer key={attempt} task={task} onFinish={handleFinish} preview />;
  }

  return (
    <div className="ds-page pla-page">
      <Navbar activePage="activities" />
      <main className="ds-container">
        <header className="ds-page-header">
          <div className="ds-page-header__text pla-topbar">
            <button type="button" className="ds-back-btn" aria-label="Voltar" onClick={toDetail}>
              <BackArrowIcon />
            </button>
            <div className="pla-titles">
              <h1 className="ds-page-header__title">Praticar atividade</h1>
              {status === "ready" ? <p className="ds-page-header__subtitle">{taskDisplayTitle(task)}</p> : null}
            </div>
          </div>
        </header>
        {body}
      </main>
    </div>
  );
}
