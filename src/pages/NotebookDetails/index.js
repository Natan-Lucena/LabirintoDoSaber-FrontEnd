import React, { useCallback, useEffect, useMemo, useState } from "react";
import "./style.css";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import iconDoubleCard from "../../assets/images/iconDoublecard.png";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import Modal from "../../components/ui/Modal";
import StatusBadge from "../../components/ui/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { useSession } from "../../auth/SessionProvider";
import { messageFor } from "../../api/client";
import { deleteNotebook, getNotebook, updateNotebook } from "../../api/content";
import {
  CATEGORY_LABELS,
  CONTENT_ERROR_FALLBACKS,
  isNotebookOwner,
} from "../../features/activities/taskUtils";
import useResolvedTasks from "../../features/activities/content/useResolvedTasks";
import ResolvedTaskList from "../../features/activities/content/ResolvedTaskList";
import NotebookEditForm from "../../features/activities/content/NotebookEditForm";

const TrashIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M5 6H19L18.1245 19.133C18.0544 20.1836 17.1818 21 16.1289 21H7.87111C6.81818 21 5.94558 20.1836 5.87554 19.133L5 6Z" stroke="currentColor" strokeWidth="2"/>
    <path d="M9 6V3H15V6" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
    <path d="M3 6H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <path d="M10 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <path d="M14 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

function NotebookDetailsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const confirm = useConfirm();
  const { userId } = useSession();
  const { notebookId } = location.state || {};

  const [entry, setEntry] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | notFound | error
  const [editOpen, setEditOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!notebookId) {
      toast.error("Caderno não identificado.");
      navigate("/activitiesMain", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notebookId, navigate]);

  const load = useCallback(async () => {
    if (!notebookId) return;
    setStatus("loading");
    try {
      const found = await getNotebook(notebookId);
      if (found) {
        setEntry(found);
        setStatus("ready");
      } else {
        setStatus("notFound");
      }
    } catch (err) {
      setStatus("error");
    }
  }, [notebookId]);

  useEffect(() => {
    load();
  }, [load]);

  const notebook = entry ? entry.notebook : null;
  const taskGroups = useMemo(() => (entry && Array.isArray(entry.taskGroups) ? entry.taskGroups : []), [entry]);
  const owner = isNotebookOwner(entry, userId);

  // Activities of the notebook: tasks of every group (+ notebook.tasks), unique, in order.
  const taskIds = useMemo(() => {
    const ids = [];
    taskGroups.forEach((g) => (g.tasksIds || []).forEach((id) => ids.push(id)));
    if (notebook && Array.isArray(notebook.tasks)) notebook.tasks.forEach((id) => ids.push(id));
    return Array.from(new Set(ids));
  }, [taskGroups, notebook]);
  const resolved = useResolvedTasks(status === "ready" ? taskIds : []);

  const failure = (err, fallback) =>
    toast.error(messageFor(err, { ...CONTENT_ERROR_FALLBACKS, default: fallback }));

  const handleDelete = async () => {
    const ok = await confirm({
      title: `Excluir ${notebook.description || "caderno"}?`,
      message: "Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteNotebook(notebook.id);
      toast.success("Caderno excluído.");
      navigate("/activitiesMain");
    } catch (err) {
      failure(err, "Não foi possível excluir o caderno.");
      setBusy(false);
      load();
    }
  };

  const handleRemoveGroup = async (group) => {
    const remaining = taskGroups.filter((g) => g.id !== group.id);
    const last = remaining.length === 0;
    const ok = await confirm({
      title: last ? "Excluir o caderno?" : `Remover ${group.name || "grupo"}?`,
      message: last
        ? "Este é o único grupo do caderno. Ao removê-lo, o caderno inteiro será excluído."
        : "O grupo sai do caderno, mas não é excluído.",
      confirmLabel: last ? "Excluir caderno" : "Remover",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(true);
    try {
      if (last) {
        await deleteNotebook(notebook.id);
        toast.success("Caderno excluído.");
        navigate("/activitiesMain");
        return;
      }
      await updateNotebook({
        taskNotebookId: notebook.id,
        description: notebook.description,
        category: notebook.category,
        taskGroupsIds: remaining.map((g) => g.id),
      });
      toast.success("Grupo removido do caderno.");
      await load();
    } catch (err) {
      failure(err, "Não foi possível remover o grupo.");
      load();
    } finally {
      setBusy(false);
    }
  };

  const backToActivities = () => navigate("/activitiesMain");

  const header = (title, actions) => (
    <header className="ds-page-header nbd-header">
      <div className="ds-page-header__text nbd-topbar">
        <button type="button" className="ds-back-btn" aria-label="Voltar" onClick={backToActivities}>
          <BackArrowIcon />
        </button>
        <div className="nbd-titles">
          <h1 className="ds-page-header__title">{title}</h1>
        </div>
      </div>
      {actions}
    </header>
  );

  if (!notebookId) return null;

  if (status === "loading") {
    return (
      <div className="ds-page nbd-page">
        <Navbar activePage="activities" />
        <main className="ds-container ds-container--narrow nbd-container" aria-busy="true">
          {header("Caderno")}
          <LoadingState message="Carregando caderno..." />
        </main>
      </div>
    );
  }

  if (status === "notFound" || status === "error") {
    return (
      <div className="ds-page nbd-page">
        <Navbar activePage="activities" />
        <main className="ds-container ds-container--narrow nbd-container">
          {header("Caderno")}
          {status === "notFound" ? (
            <EmptyState
              title="Caderno não encontrado."
              actions={
                <button type="button" className="ds-btn ds-btn--primary" onClick={backToActivities}>
                  Voltar
                </button>
              }
            />
          ) : (
            <ErrorState
              message="Não foi possível carregar o caderno."
              onRetry={load}
              retryLabel="Tentar novamente"
            />
          )}
        </main>
      </div>
    );
  }

  const actions = owner ? (
    <div className="ds-page-header__actions nbd-actions">
      <button type="button" className="ds-btn ds-btn--secondary" onClick={() => setEditOpen(true)}>
        Editar Caderno
      </button>
      <button type="button" className="ds-btn ds-btn--danger-soft" onClick={handleDelete} disabled={busy}>
        Excluir Caderno
      </button>
    </div>
  ) : null;

  return (
    <div className="ds-page nbd-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow nbd-container">
        {header(notebook.description || "Caderno sem descrição", actions)}

        <section className="ds-card nbd-info-card">
          <span className="ds-badge">{CATEGORY_LABELS[notebook.category] || notebook.category}</span>
          <span className="nbd-info-count">
            {taskGroups.length} grupo(s) · {taskIds.length} atividade(s)
          </span>
          {!owner && <StatusBadge tone="neutral">Caderno de outro profissional</StatusBadge>}
        </section>

        <section className="ds-card nbd-list-card">
          <div className="nbd-section-head">
            <h2 className="nbd-section-title">Grupos do caderno</h2>
            {owner && (
              <button
                type="button"
                className="ds-btn ds-btn--primary"
                onClick={() =>
                  navigate("/GroupSelect", {
                    state: { notebookId: notebook.id, currentGroupIds: taskGroups.map((g) => g.id) },
                  })
                }
              >
                Adicionar grupos
              </button>
            )}
          </div>
          {taskGroups.length === 0 ? (
            <p className="nbd-status">Nenhum grupo encontrado neste caderno.</p>
          ) : (
            <div className="nbd-list">
              {taskGroups.map((group) => (
                <div className="nbd-row" key={group.id}>
                  <button
                    type="button"
                    className="nbd-row-main"
                    onClick={() => navigate("/GroupDetails", { state: { groupId: group.id } })}
                  >
                    <span className="nbd-row-icon"><img src={iconDoubleCard} alt="" /></span>
                    <span className="nbd-row-text">
                      <span className="nbd-row-title">{group.name || "Grupo sem nome"}</span>
                      <span className="ds-badge nbd-row-badge">
                        {CATEGORY_LABELS[group.category] || group.category}
                      </span>
                    </span>
                    <span className="nbd-row-chevron" aria-hidden="true">›</span>
                  </button>
                  {owner && (
                    <button
                      type="button"
                      className="ds-btn ds-btn--ghost ds-btn--icon nbd-row-delete"
                      onClick={() => handleRemoveGroup(group)}
                      disabled={busy}
                      title="Remover grupo do caderno"
                      aria-label={`Remover ${group.name || "grupo"} do caderno`}
                    >
                      <TrashIcon />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="ds-card nbd-list-card">
          <div className="nbd-section-head">
            <h2 className="nbd-section-title">Atividades do caderno</h2>
          </div>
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

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Editar Caderno" size="lg">
        <NotebookEditForm
          notebook={notebook}
          taskGroups={taskGroups}
          onCancel={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            load();
          }}
        />
      </Modal>
    </div>
  );
}

export default NotebookDetailsPage;
