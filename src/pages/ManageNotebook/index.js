import React, { useCallback, useEffect, useState } from "react";
import "./style.css";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import iconCard from "../../assets/images/caderneta.png";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import SearchBar from "../../components/ui/SearchBar/Search";
import PageTurner from "../../components/ui/PageTurner";
import StatusBadge from "../../components/ui/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { useSession } from "../../auth/SessionProvider";
import { messageFor } from "../../api/client";
import { deleteNotebook, listNotebooks } from "../../api/content";
import {
  CATEGORY_LABELS,
  CONTENT_ERROR_FALLBACKS,
  isNotebookOwner,
} from "../../features/activities/taskUtils";

const TrashIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M5 6H19L18.1245 19.133C18.0544 20.1836 17.1818 21 16.1289 21H7.87111C6.81818 21 5.94558 20.1836 5.87554 19.133L5 6Z" stroke="currentColor" strokeWidth="2" />
    <path d="M9 6V3H15V6" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <path d="M3 6H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M10 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M14 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const itemsPerPage = 3;

function ManageNotebookPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { userId } = useSession();

  const [notebooks, setNotebooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchNotebooks = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      setNotebooks(await listNotebooks());
    } catch (error) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotebooks();
  }, [fetchNotebooks]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const handleDeleteClick = async (e, notebook) => {
    e.stopPropagation();
    const ok = await confirm({
      title: `Excluir ${notebook.description || "caderno"}?`,
      message: "Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteNotebook(notebook.id);
      setNotebooks((prev) => prev.filter((item) => item.notebook.id !== notebook.id));
      toast.success("Caderno excluído.");
    } catch (error) {
      toast.error(
        messageFor(error, { ...CONTENT_ERROR_FALLBACKS, default: "Não foi possível excluir o caderno." })
      );
      fetchNotebooks();
    }
  };

  // --- FILTRO E PAGINAÇÃO ---
  const term = searchTerm.toLowerCase();
  const filteredNotebooks = notebooks.filter((item) =>
    (item.notebook.description || "").toLowerCase().includes(term)
  );

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentNotebooks = filteredNotebooks.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredNotebooks.length / itemsPerPage);

  return (
    <div className="ds-page mnb-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow mnb-container">
        <header className="ds-page-header mnb-header">
          <div className="ds-page-header__text mnb-topbar">
            <button
              type="button"
              className="ds-back-btn"
              aria-label="Voltar"
              onClick={() => navigate("/activitiesMain")}
            >
              <BackArrowIcon />
            </button>
            <div className="mnb-titles">
              <h1 className="ds-page-header__title">Gerenciar cadernos</h1>
              <p className="ds-page-header__subtitle">Gerencie os cadernos</p>
            </div>
          </div>

          <div className="ds-page-header__actions mnb-actions">
            <SearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm} placeholder="Pesquisar..." />

            <button type="button" className="ds-btn ds-btn--primary" onClick={() => navigate("/addNotebook")}>
              Novo Caderno
            </button>
          </div>
        </header>

        <section className="ds-card mnb-list-card">
          {loading ? (
            <LoadingState message="Carregando cadernos..." />
          ) : loadError ? (
            <ErrorState message="Não foi possível carregar os cadernos." onRetry={fetchNotebooks} />
          ) : filteredNotebooks.length === 0 ? (
            <EmptyState title="Nenhum caderno encontrado." />
          ) : (
            <div className="mnb-list">
              {currentNotebooks.map((item) => {
                const notebook = item.notebook;
                const owner = isNotebookOwner(item, userId);
                return (
                  <div className="mnb-row" key={notebook.id}>
                    <button
                      type="button"
                      className="mnb-row-main"
                      onClick={() => navigate("/NotebookDetails", { state: { notebookId: notebook.id } })}
                    >
                      <span className="mnb-row-icon">
                        <img src={iconCard} alt="" />
                      </span>
                      <span className="mnb-row-text">
                        <span className="mnb-row-title">{notebook.description || "Caderno sem descrição"}</span>
                        <span className="mnb-row-badges">
                          <span className="ds-badge mnb-row-badge">
                            {CATEGORY_LABELS[notebook.category] || notebook.category}
                          </span>
                          {!owner && <StatusBadge tone="neutral">De outro profissional</StatusBadge>}
                        </span>
                      </span>
                      <span className="mnb-row-chevron" aria-hidden="true">
                        ›
                      </span>
                    </button>
                    {owner && (
                      <button
                        type="button"
                        className="ds-btn ds-btn--ghost ds-btn--icon mnb-row-delete"
                        onClick={(e) => handleDeleteClick(e, notebook)}
                        title="Excluir caderno"
                        aria-label={`Excluir ${notebook.description || "caderno"}`}
                      >
                        <TrashIcon />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="mnb-pager">
          <PageTurner currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
        </div>
      </main>
    </div>
  );
}

export default ManageNotebookPage;
