import React, { useState, useEffect } from "react";
import axios from "axios";
import "./style.css";
import iconArrowLeft from "../../assets/images/seta_icon_esquerda.png";
import iconCard from "../../assets/images/caderneta.png";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import SearchBar from "../../components/ui/SearchBar/Search";
import PageTurner from "../../components/ui/PageTurner";

// --- 1. MODAL DE CONFIRMAÇÃO DE EXCLUSÃO ---
const DeleteModal = ({ isOpen, onClose, onConfirm }) => {
  if (!isOpen) return null;

  return (
    <div className="ds-modal-overlay">
      <div
        className="ds-modal ds-modal--sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mnb-delete-title"
      >
        <div className="ds-modal__header">
          <h2 id="mnb-delete-title" className="ds-modal__title">
            Excluir Caderno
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
          <p className="mnb-modal-text">
            Tem certeza que deseja excluir este caderno? Esta ação não pode ser
            desfeita e excluirá as tarefas associadas.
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

// --- 2. NOVO MODAL DE AVISO (Sucesso/Erro) ---
const WarningModal = ({ isOpen, onClose, title, message }) => {
  if (!isOpen) return null;

  return (
    <div className="ds-modal-overlay">
      <div
        className="ds-modal ds-modal--sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mnb-warning-title"
      >
        <div className="ds-modal__header">
          <h2 id="mnb-warning-title" className="ds-modal__title">
            {title}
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
          <p className="mnb-modal-text">{message}</p>
        </div>
        <div className="ds-modal__footer">
          <button
            type="button"
            className="ds-btn ds-btn--primary"
            onClick={onClose}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};

// --- ÍCONE LIXEIRA ---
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

function ManageNotebookPage() {
  const navigate = useNavigate();

  // --- ESTADOS ---
  const [notebooks, setNotebooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Estados dos Modais
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [notebookToDelete, setNotebookToDelete] = useState(null);

  // Estado do Modal de Aviso (Substitui o Alert)
  const [warningModal, setWarningModal] = useState({
    isOpen: false,
    title: "",
    message: "",
  });

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 3;

  const categoryMap = {
    reading: "Leitura",
    writing: "Escrita",
    vocabulary: "Vocabulário",
    comprehension: "Compreensão",
  };

  // --- BUSCAR DADOS ---
  useEffect(() => {
    fetchNotebooks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const fetchNotebooks = async () => {
    try {
      const token = localStorage.getItem("authToken");
      if (!token) {
        navigate("/");
        return;
      }
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const response = await axios.get(
        `${process.env.REACT_APP_API_BASE_URL}/task-notebook/`,
        config
      );

      if (Array.isArray(response.data)) {
        setNotebooks(response.data);
      }
      setLoading(false);
    } catch (error) {
      console.error("Erro ao buscar cadernos:", error);
      setLoading(false);
    }
  };

  const handleNotebookClick = (id) => {
    navigate("/NotebookDetails", { state: { notebookId: id } });
  };

  // --- LÓGICA DE EXCLUSÃO ---
  const handleDeleteClick = (e, id) => {
    e.stopPropagation();
    setNotebookToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!notebookToDelete) return;

    try {
      const token = localStorage.getItem("authToken");
      const config = { headers: { Authorization: `Bearer ${token}` } };

      await axios.delete(
        `${process.env.REACT_APP_API_BASE_URL}/task-notebook/delete/${notebookToDelete}`,
        config
      );

      setNotebooks(
        notebooks.filter((item) => item.notebook.id !== notebookToDelete)
      );

      // Fecha modal de delete
      setIsDeleteModalOpen(false);
      setNotebookToDelete(null);

      // Abre modal de Sucesso (Substituindo Alert)
      setWarningModal({
        isOpen: true,
        title: "Sucesso",
        message: "Caderno excluído com sucesso!",
      });
    } catch (error) {
      console.error("Erro ao excluir:", error);

      // Fecha modal de delete e Abre modal de Erro (Substituindo Alert)
      setIsDeleteModalOpen(false);
      setWarningModal({
        isOpen: true,
        title: "Erro",
        message: "Não foi possível excluir o caderno. Tente novamente.",
      });
    }
  };

  const closeWarningModal = () => {
    setWarningModal({ ...warningModal, isOpen: false });
  };

  // --- FILTRO E PAGINAÇÃO ---
  const filteredNotebooks = notebooks.filter((item) => {
    const description = item.notebook.description || "";
    return description.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentNotebooks = filteredNotebooks.slice(
    indexOfFirstItem,
    indexOfLastItem
  );
  const totalPages = Math.ceil(filteredNotebooks.length / itemsPerPage);

  return (
    <div className="ds-page mnb-page">
      {/* Modal de Confirmação (Sim/Não) */}
      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={confirmDelete}
      />

      {/* Modal de Aviso (Sucesso/Erro) */}
      <WarningModal
        isOpen={warningModal.isOpen}
        onClose={closeWarningModal}
        title={warningModal.title}
        message={warningModal.message}
      />

      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow mnb-container">
        <header className="ds-page-header mnb-header">
          <div className="ds-page-header__text mnb-topbar">
            <a
              href="/activitiesMain"
              className="ds-btn ds-btn--secondary ds-btn--icon mnb-back"
              aria-label="Voltar"
            >
              <img src={iconArrowLeft} alt="" />
            </a>
            <div className="mnb-titles">
              <h1 className="ds-page-header__title">Gerenciar cadernos</h1>
              <p className="ds-page-header__subtitle">Gerencie os cadernos</p>
            </div>
          </div>

          <div className="ds-page-header__actions mnb-actions">
            <SearchBar
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              placeholder="Pesquisar..."
              onFilterClick={() => console.log("Filtro clicado")}
            />

            <button
              type="button"
              className="ds-btn ds-btn--primary"
              onClick={() => navigate("/addNotebook")}
            >
              Novo Caderno
            </button>
          </div>
        </header>

        <section className="ds-card mnb-list-card">
          {loading ? (
            <p className="mnb-status">Carregando cadernos...</p>
          ) : filteredNotebooks.length === 0 ? (
            <p className="mnb-status">Nenhum caderno encontrado.</p>
          ) : (
            <div className="mnb-list">
              {currentNotebooks.map((item) => {
                const notebook = item.notebook;
                return (
                  <div className="mnb-row" key={notebook.id}>
                    <button
                      type="button"
                      className="mnb-row-main"
                      onClick={() => handleNotebookClick(notebook.id)}
                    >
                      <span className="mnb-row-icon">
                        <img src={iconCard} alt="" />
                      </span>
                      <span className="mnb-row-text">
                        <span className="mnb-row-title">
                          {notebook.description || "Caderno sem descrição"}
                        </span>
                        <span className="ds-badge mnb-row-badge">
                          {categoryMap[notebook.category] || notebook.category}
                        </span>
                      </span>
                      <span className="mnb-row-chevron" aria-hidden="true">
                        ›
                      </span>
                    </button>
                    <button
                      type="button"
                      className="ds-btn ds-btn--ghost ds-btn--icon mnb-row-delete"
                      onClick={(e) => handleDeleteClick(e, notebook.id)}
                      title="Remover CADERNO"
                      aria-label="Remover CADERNO"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="mnb-pager">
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

export default ManageNotebookPage;
