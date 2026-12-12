import React, { useCallback, useEffect, useState } from "react";
import "./style.css";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import iconActivitie from "../../assets/images/iconActivitie.png";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import SearchBar from "../../components/ui/SearchBar/Search";
import PageTurner from "../../components/ui/PageTurner";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { useSession } from "../../auth/SessionProvider";
import { getApiError, messageFor } from "../../api/client";
import { deleteTask, listTasks } from "../../api/tasks";
import {
  CATEGORY_LABELS,
  CONTENT_ERROR_FALLBACKS,
  TASK_TYPE_LABELS,
  canEditTask,
  isPrintableTask,
} from "../../features/activities/taskUtils";

// Ícone movido para fora para evitar recriação a cada render
const TrashIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M5 6H19L18.1245 19.133C18.0544 20.1836 17.1818 21 16.1289 21H7.87111C6.81818 21 5.94558 20.1836 5.87554 19.133L5 6Z"
      stroke="currentColor"
      strokeWidth="2"
    />
    <path d="M9 6V3H15V6" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <path d="M3 6H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M10 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M14 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const itemsPerPage = 4;

function ManageActivitiesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { userId } = useSession();

  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchActivities = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      setActivities(await listTasks());
    } catch (error) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  // Resetar a página para 1 quando pesquisar
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const handleDeleteClick = async (e, activity) => {
    e.stopPropagation();
    const ok = await confirm({
      title: "Excluir Atividade?",
      message: "Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteTask(activity.id);
      setActivities((prev) => prev.filter((act) => act.id !== activity.id));
      toast.success("Atividade excluída.");
    } catch (error) {
      toast.error(
        messageFor(error, {
          ...CONTENT_ERROR_FALLBACKS,
          default: "Não foi possível excluir a atividade.",
        })
      );
      if (getApiError(error).status === 404) fetchActivities();
    }
  };

  const handleActivityClick = (activity) => {
    if (isPrintableTask(activity)) {
      navigate(`/atividades/${encodeURIComponent(activity.id)}/imprimir`);
      return;
    }
    navigate("/activityDetails", { state: { activityId: activity.id } });
  };

  // --- LÓGICA DE FILTRO E PAGINAÇÃO ---
  const term = searchTerm.toLowerCase();
  const filteredActivities = activities.filter((activity) =>
    String(activity.prompt || activity.title || "").toLowerCase().includes(term)
  );

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentActivities = filteredActivities.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredActivities.length / itemsPerPage);

  return (
    <div className="ds-page mact-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow mact-container">
        <header className="ds-page-header mact-header">
          <div className="ds-page-header__text mact-topbar">
            <button
              type="button"
              className="ds-back-btn"
              aria-label="Voltar"
              onClick={() => navigate("/activitiesMain")}
            >
              <BackArrowIcon />
            </button>
            <div className="mact-titles">
              <h1 className="ds-page-header__title">Atividades</h1>
              <p className="ds-page-header__subtitle">Gerencie as atividades</p>
            </div>
          </div>

          <div className="ds-page-header__actions mact-actions">
            <SearchBar
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              placeholder="Pesquisar..."
            />

            <button
              type="button"
              className="ds-btn ds-btn--primary"
              onClick={() => navigate("/CreateNewActivitie")}
            >
              Nova Atividade
            </button>
          </div>
        </header>

        <section className="ds-card mact-list-card">
          {loading ? (
            <LoadingState message="Carregando atividades..." />
          ) : loadError ? (
            <ErrorState message="Não foi possível carregar as atividades." onRetry={fetchActivities} />
          ) : filteredActivities.length === 0 ? (
            <EmptyState
              title="Nenhuma atividade encontrada."
              text={activities.length === 0 ? "Crie sua primeira atividade para vê-la aqui." : undefined}
            />
          ) : (
            <div className="mact-list">
              {currentActivities.map((activity) => (
                <div className="mact-row" key={activity.id}>
                  <button
                    type="button"
                    className="mact-row-main"
                    onClick={() => handleActivityClick(activity)}
                  >
                    <span className="mact-row-icon">
                      <img src={iconActivitie} alt="" />
                    </span>
                    <span className="mact-row-text">
                      <span className="mact-row-title">{activity.prompt || activity.title}</span>
                      <span className="mact-row-badges">
                        <span className="ds-badge mact-row-badge">
                          {TASK_TYPE_LABELS[activity.type] || activity.type}
                        </span>
                        <span className="ds-badge ds-badge--neutral mact-row-badge">
                          {CATEGORY_LABELS[activity.category] || activity.category}
                        </span>
                      </span>
                    </span>
                    <span className="mact-row-chevron" aria-hidden="true">
                      ›
                    </span>
                  </button>

                  {canEditTask(activity, userId) && (
                    <button
                      type="button"
                      className="ds-btn ds-btn--ghost ds-btn--icon mact-row-delete"
                      onClick={(e) => handleDeleteClick(e, activity)}
                      title="Excluir atividade"
                      aria-label="Excluir atividade"
                    >
                      <TrashIcon />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="mact-pager">
          <PageTurner
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      </main>
    </div>
  );
}

export default ManageActivitiesPage;
