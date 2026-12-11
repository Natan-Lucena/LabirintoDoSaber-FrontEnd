// Edit activity — /atividades/:taskId/editar (F4). Type is fixed; new types reuse the
// create form prefilled; multiple choice uses its own form (mobile NewTaskScreen logic).
import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { getApiError } from "../../api/client";
import { getTask } from "../../api/tasks";
import { useSession } from "../../auth/SessionProvider";
import { TASK_TYPE_LABELS, canEditTask, isLibraryTask, isMultipleChoiceType } from "../../features/activities/taskUtils";
import ActivityForm from "../../features/activities/editor/ActivityForm";
import MultipleChoiceEditForm from "../../features/activities/editor/MultipleChoiceEditForm";
import { isActivityType } from "../../features/activities/editor/schema";

export default function EditActivityPage() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { userId, loading: sessionLoading } = useSession();

  const [task, setTask] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | notFound | error
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    setTask(null);
    getTask(taskId)
      .then((data) => {
        if (!active) return;
        setTask(data);
        setStatus("ready");
      })
      .catch((err) => {
        if (!active) return;
        setStatus(getApiError(err).status === 404 ? "notFound" : "error");
      });
    return () => {
      active = false;
    };
  }, [taskId, attempt]);

  const cameWithHistory = location.key !== "default";
  const goBack = useCallback(() => {
    if (cameWithHistory) navigate(-1);
    else navigate("/activitiesMain");
  }, [cameWithHistory, navigate]);

  const openDetails = useCallback(
    () => navigate("/activityDetails", { state: { activityId: taskId }, replace: true }),
    [navigate, taskId],
  );

  // After saving: back to the detail the user came from, else open it (replace).
  const onSaved = useCallback(() => {
    const from = location.state && location.state.from;
    if (from === "activityDetails" || (!from && cameWithHistory)) navigate(-1);
    else openDetails();
  }, [cameWithHistory, location.state, navigate, openDetails]);

  let subtitle = "Banco de atividades";
  if (status === "ready" && task) subtitle = TASK_TYPE_LABELS[task.type] || subtitle;

  const renderBody = () => {
    if (status === "loading" || sessionLoading) return <LoadingState message="Carregando atividade..." />;
    if (status === "notFound") {
      return (
        <EmptyState
          className="aed-state"
          title="Atividade não encontrada."
          actions={
            <button type="button" className="ds-btn ds-btn--primary" onClick={goBack}>
              Voltar
            </button>
          }
        />
      );
    }
    if (status === "error" || !task) {
      return (
        <ErrorState
          className="aed-state"
          message="Não foi possível carregar a atividade."
          onRetry={() => setAttempt((n) => n + 1)}
          retryLabel="Tentar novamente"
        />
      );
    }
    if (isLibraryTask(task)) {
      return (
        <EmptyState
          className="aed-state"
          title="Atividade pronta"
          text={'Atividades prontas não podem ser alteradas. Use "Duplicar para editar".'}
          actions={
            <button type="button" className="ds-btn ds-btn--primary" onClick={openDetails}>
              Ver atividade
            </button>
          }
        />
      );
    }
    if (!canEditTask(task, userId)) {
      return (
        <EmptyState
          className="aed-state"
          title="Você não tem acesso a esta atividade."
          actions={
            <button type="button" className="ds-btn ds-btn--primary" onClick={goBack}>
              Voltar
            </button>
          }
        />
      );
    }
    if (isMultipleChoiceType(task.type)) {
      return <MultipleChoiceEditForm key={task.id} task={task} onCancel={goBack} onSaved={onSaved} />;
    }
    if (isActivityType(task.type)) {
      return <ActivityForm key={task.id} type={task.type} task={task} onCancel={goBack} onSaved={onSaved} />;
    }
    return (
      <EmptyState
        className="aed-state"
        title="Este tipo de atividade não pode ser editado aqui."
        actions={
          <button type="button" className="ds-btn ds-btn--primary" onClick={goBack}>
            Voltar
          </button>
        }
      />
    );
  };

  return (
    <div className="ds-page">
      <Navbar activePage="activities" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text aed-page-head">
            <button type="button" className="ds-back-btn" aria-label="Voltar" onClick={goBack}>
              <BackArrowIcon />
            </button>
            <div className="aed-page-head__copy">
              <h1 className="ds-page-header__title">Editar atividade</h1>
              <p className="ds-page-header__subtitle">{subtitle}</p>
            </div>
          </div>
        </header>
        {renderBody()}
      </main>
    </div>
  );
}
