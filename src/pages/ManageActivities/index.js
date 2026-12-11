import React, { useState, useEffect } from "react";
import "./style.css";
import axios from "axios";
import iconArrowLeft from "../../assets/images/seta_icon_esquerda.png";
import iconActivitie from "../../assets/images/iconActivitie.png";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import SearchBar from "../../components/ui/SearchBar/Search"; // Importação do SearchBar
import PageTurner from "../../components/ui/PageTurner";

const DeleteModal = ({ isOpen, onClose, onConfirm }) => {
  if (!isOpen) return null;

  return (
    <div className="ds-modal-overlay">
      <div
        className="ds-modal ds-modal--sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mact-delete-title"
      >
        <div className="ds-modal__header">
          <h2 id="mact-delete-title" className="ds-modal__title">
            Excluir Atividade
          </h2>
          <button
            type="button"
            className="ds-modal__close"
            aria-label="Fechar"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="ds-modal__body">
          <p className="mact-modal-text">
            Tem certeza que deseja excluir esta atividade? Esta ação não pode
            ser desfeita.
          </p>
        </div>
        <div className="ds-modal__footer">
          <button
            type="button"
            className="ds-btn ds-btn--secondary"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="ds-btn ds-btn--danger"
            onClick={onConfirm}
          >
            Excluir
          </button>
        </div>
      </div>
    </div>
  );
};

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
    <path
      d="M9 6V3H15V6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path d="M3 6H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M10 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M14 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

function ManageActivitiesPage() {
  const navigate = useNavigate();

  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  // Estado da Pesquisa
  const [searchTerm, setSearchTerm] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activityToDelete, setActivityToDelete] = useState(null);

  const categoryMap = {
    reading: "Leitura",
    writing: "Escrita",
    vocabulary: "Vocabulário",
    comprehension: "Compreensão",
  };

  useEffect(() => {
    fetchActivities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resetar a página para 1 quando pesquisar
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const fetchActivities = async () => {
    try {
      const token = localStorage.getItem("authToken");
      if (!token) {
        navigate("/");
        return;
      }

      const config = {
        headers: { Authorization: `Bearer ${token}` },
      };

      const response = await axios.get(
        `${process.env.REACT_APP_API_BASE_URL}/task/`,
        config
      );

      if (Array.isArray(response.data)) {
        setActivities(response.data);
      } else {
        console.error("Formato inesperado:", response.data);
      }
      setLoading(false);
    } catch (error) {
      console.error("Erro ao buscar atividades:", error);
      setLoading(false);
    }
  };

  const handleDeleteClick = (e, id) => {
    e.stopPropagation();
    setActivityToDelete(id);
    setIsModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!activityToDelete) return;

    try {
      const token = localStorage.getItem("authToken");
      const config = {
        headers: { Authorization: `Bearer ${token}` },
      };

      await axios.delete(
        `${process.env.REACT_APP_API_BASE_URL}/task/delete/${activityToDelete}`,
        config
      );

      setActivities(activities.filter((act) => act.id !== activityToDelete));
      setIsModalOpen(false);
      setActivityToDelete(null);
      // alert("Atividade excluída com sucesso!"); // Opcional
    } catch (error) {
      console.error("Erro ao excluir:", error);
      alert("Erro ao excluir atividade.");
      setIsModalOpen(false);
    }
  };

  const handleActivityClick = (id) => {
    navigate(`/activityDetails`, { state: { activityId: id } });
  };

  // --- LÓGICA DE FILTRO E PAGINAÇÃO ---
  const filteredActivities = activities.filter((activity) =>
    activity.prompt.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentActivities = filteredActivities.slice(
    indexOfFirstItem,
    indexOfLastItem
  );
  const totalPages = Math.ceil(filteredActivities.length / itemsPerPage);

  return (
    <div className="ds-page mact-page">
      <DeleteModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onConfirm={confirmDelete}
      />

      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow mact-container">
        <header className="ds-page-header mact-header">
          <div className="ds-page-header__text mact-topbar">
            <a
              href="/activitiesMain"
              className="ds-btn ds-btn--secondary ds-btn--icon mact-back"
              aria-label="Voltar"
            >
              <img src={iconArrowLeft} alt="" />
            </a>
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
              onFilterClick={() => console.log("Filtro clicado")}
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
            <p className="mact-status">Carregando atividades...</p>
          ) : filteredActivities.length === 0 ? (
            <p className="mact-status">Nenhuma atividade encontrada.</p>
          ) : (
            <div className="mact-list">
              {currentActivities.map((activity) => (
                <div className="mact-row" key={activity.id}>
                  <button
                    type="button"
                    className="mact-row-main"
                    onClick={() => handleActivityClick(activity.id)}
                  >
                    <span className="mact-row-icon">
                      <img src={iconActivitie} alt="" />
                    </span>
                    <span className="mact-row-text">
                      <span className="mact-row-title">{activity.prompt}</span>
                      <span className="ds-badge mact-row-badge">
                        {categoryMap[activity.category] || activity.category}
                      </span>
                    </span>
                    <span className="mact-row-chevron" aria-hidden="true">
                      ›
                    </span>
                  </button>

                  <button
                    type="button"
                    className="ds-btn ds-btn--ghost ds-btn--icon mact-row-delete"
                    onClick={(e) => handleDeleteClick(e, activity.id)}
                    title="Remover Atividade"
                    aria-label="Remover Atividade"
                  >
                    <TrashIcon />
                  </button>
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
