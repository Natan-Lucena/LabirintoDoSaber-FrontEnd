import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import { LoadingState, ErrorState, EmptyState } from "../../components/ui/StateBlocks";
import { getTask } from "../../api/tasks";
import { getApiError } from "../../api/client";
import { printPage } from "../../lib/share";
import PrintableSheet, { printableContentOf } from "../../features/activities/PrintableSheet";
import { isPrintableTask } from "../../features/activities/taskUtils";

export default function PrintablePage() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: "loading", task: null });
  // Local state only: the child's name is never stored, put in the URL, logged or sent.
  const [childName, setChildName] = useState("");

  const load = useCallback(() => {
    let cancelled = false;
    setState({ status: "loading", task: null });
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

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/activitiesMain");
  };

  const { status, task } = state;
  const content = status === "ready" ? printableContentOf(task) : null;
  const printable = status === "ready" && isPrintableTask(task) && content;

  let body;
  if (status === "loading") {
    body = <LoadingState message="Carregando atividade" />;
  } else if (status === "notfound") {
    body = (
      <EmptyState
        title="Atividade não encontrada."
        actions={
          <button type="button" className="ds-btn ds-btn--primary" onClick={goBack}>
            Voltar
          </button>
        }
      />
    );
  } else if (status === "error") {
    body = <ErrorState message="Não foi possível carregar a atividade." onRetry={load} />;
  } else if (!printable) {
    body = (
      <EmptyState
        title="Esta atividade não é imprimível."
        actions={
          <button type="button" className="ds-btn ds-btn--primary" onClick={goBack}>
            Voltar
          </button>
        }
      />
    );
  } else {
    body = (
      <>
        <div className="prt-controls ds-no-print">
          <div className="ds-field">
            <label className="ds-label" htmlFor="prt-child-name">
              Nome da criança (opcional)
            </label>
            <input
              id="prt-child-name"
              className="ds-input"
              type="text"
              maxLength={40}
              autoComplete="off"
              value={childName}
              aria-describedby="prt-child-name-hint"
              onChange={(e) => setChildName(e.target.value)}
            />
            <p className="ds-field__hint prt-hint" id="prt-child-name-hint">
              Aparece só no PDF; não é salvo.
            </p>
          </div>
        </div>

        <PrintableSheet task={task} childName={childName} />

        <p className="prt-print-hint ds-no-print">
          Para salvar em PDF, escolha “Salvar como PDF” na janela de impressão.
        </p>

        <div className="ds-action-bar">
          <button type="button" className="ds-btn ds-btn--primary" onClick={printPage}>
            Imprimir
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="ds-page prt-page">
      <Navbar activePage="activities" />
      <main className="ds-container">
        <header className="ds-page-header ds-no-print">
          <div className="ds-page-header__text prt-topbar">
            <button type="button" className="ds-back-btn" aria-label="Voltar" onClick={goBack}>
              <BackArrowIcon />
            </button>
            <div className="prt-titles">
              <h1 className="ds-page-header__title">Imprimível</h1>
              {content ? <p className="ds-page-header__subtitle">{content.title}</p> : null}
            </div>
          </div>
        </header>
        {body}
      </main>
    </div>
  );
}
