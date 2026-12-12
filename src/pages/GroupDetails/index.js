import React, { useCallback, useEffect, useState } from "react";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import Modal from "../../components/ui/Modal";
import StatusBadge from "../../components/ui/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { useNavigate, useLocation } from "react-router-dom";
import { useSession } from "../../auth/SessionProvider";
import { getApiError, messageFor } from "../../api/client";
import { deleteGroup, getGroup } from "../../api/content";
import {
  CATEGORY_LABELS,
  CONTENT_ERROR_FALLBACKS,
  isGroupOwner,
} from "../../features/activities/taskUtils";
import useResolvedTasks from "../../features/activities/content/useResolvedTasks";
import ResolvedTaskList from "../../features/activities/content/ResolvedTaskList";
import GroupForm from "../../features/activities/content/GroupForm";

const EMPTY_IDS = [];

function GroupDetailsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const confirm = useConfirm();
  const { userId } = useSession();
  const groupId = location.state?.groupId;

  const [group, setGroup] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | unavailable | error
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!groupId) navigate("/activitiesMain", { replace: true });
  }, [groupId, navigate]);

  const load = useCallback(async () => {
    if (!groupId) return;
    setStatus("loading");
    try {
      const data = await getGroup(groupId);
      setGroup(data);
      setStatus("ready");
    } catch (err) {
      const { status: httpStatus } = getApiError(err);
      setStatus(httpStatus === 403 || httpStatus === 404 ? "unavailable" : "error");
    }
  }, [groupId]);

  useEffect(() => {
    load();
  }, [load]);

  const taskIds = group && Array.isArray(group.tasksIds) ? group.tasksIds : EMPTY_IDS;
  const resolved = useResolvedTasks(status === "ready" ? taskIds : EMPTY_IDS);
  const owner = isGroupOwner(group, userId);

  const handleDelete = async () => {
    const ok = await confirm({
      title: `Excluir ${group.name}?`,
      message: "As atividades continuam no banco.",
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteGroup(group.id);
      toast.success("Grupo excluído.");
      navigate("/activitiesMain");
    } catch (err) {
      toast.error(
        messageFor(err, { ...CONTENT_ERROR_FALLBACKS, default: "Não foi possível excluir o grupo." })
      );
      setDeleting(false);
      load();
    }
  };

  const backToActivities = () => navigate("/activitiesMain");

  const header = (title, subtitle, actions) => (
    <header className="ds-page-header gd-header">
      <div className="ds-page-header__text gd-header-text">
        <button type="button" className="ds-back-btn" aria-label="Voltar" onClick={backToActivities}>
          <BackArrowIcon />
        </button>
        <div className="gd-header-copy">
          <h1 className="ds-page-header__title">{title}</h1>
          {subtitle && <p className="ds-page-header__subtitle">{subtitle}</p>}
        </div>
      </div>
      {actions}
    </header>
  );

  if (!groupId) return null;

  if (status === "loading") {
    return (
      <div className="ds-page gd-page">
        <Navbar activePage="activities" />
        <main className="ds-container ds-container--narrow gd-content" aria-busy="true">
          {header("Grupo de Atividades", "Detalhes do grupo de atividades")}
          <LoadingState message="Carregando grupo..." />
        </main>
      </div>
    );
  }

  if (status === "unavailable") {
    return (
      <div className="ds-page gd-page">
        <Navbar activePage="activities" />
        <main className="ds-container ds-container--narrow gd-content">
          {header("Grupo de Atividades")}
          <EmptyState
            title="Grupo indisponível"
            text="Este grupo não pertence à sua conta ou foi excluído."
            actions={
              <button type="button" className="ds-btn ds-btn--primary" onClick={backToActivities}>
                Voltar
              </button>
            }
          />
        </main>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="ds-page gd-page">
        <Navbar activePage="activities" />
        <main className="ds-container ds-container--narrow gd-content">
          {header("Grupo de Atividades")}
          <ErrorState
            message="Não foi possível carregar o grupo."
            onRetry={load}
            retryLabel="Tentar de novo"
          />
        </main>
      </div>
    );
  }

  const actions = owner ? (
    <div className="ds-page-header__actions gd-actions">
      <button type="button" className="ds-btn ds-btn--secondary" onClick={() => setEditOpen(true)}>
        Editar Grupo
      </button>
      <button
        type="button"
        className="ds-btn ds-btn--danger-soft"
        onClick={handleDelete}
        disabled={deleting}
      >
        Excluir Grupo
      </button>
    </div>
  ) : null;

  return (
    <div className="ds-page gd-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow gd-content">
        {header(group.name || "Grupo de Atividades", "Detalhes do grupo de atividades", actions)}

        <section className="ds-card gd-section">
          <h2 className="gd-section-title">Informações do Grupo</h2>
          <div className="gd-info-row">
            <span className="ds-badge gd-info-tag">
              {CATEGORY_LABELS[group.category] || group.category}
            </span>
            <span className="gd-info-count">{taskIds.length} atividade(s)</span>
            {!owner && <StatusBadge tone="neutral">Grupo de outro educador</StatusBadge>}
          </div>
        </section>

        <section className="ds-card gd-section">
          <h2 className="gd-section-title">Atividades do grupo</h2>
          <ResolvedTaskList
            ids={taskIds}
            byId={resolved.byId}
            loading={resolved.loading}
            error={resolved.error}
            onRetry={resolved.reload}
            emptyText="Sem atividades"
            onOpen={(task) => navigate("/activityDetails", { state: { activityId: task.id } })}
          />
        </section>
      </main>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Editar Grupo" size="lg">
        <GroupForm
          group={group}
          variant="modal"
          idPrefix="gd-edit"
          onCancel={() => setEditOpen(false)}
          onSaved={(updated) => {
            setGroup(updated);
            setEditOpen(false);
          }}
        />
      </Modal>
    </div>
  );
}

export default GroupDetailsPage;
