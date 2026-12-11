import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner/index.js";
import iconDocumento from "../../assets/images/icon-documento.png";
import iconEdit from "../../assets/images/edit.png";
import iconTrash from "../../assets/images/trash.png";

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

const ITEMS_PER_PAGE = 4;

function formatDate(isoString) {
  if (!isoString) return "";
  return new Date(isoString).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

const DeleteModal = ({ target, onClose, onConfirm }) => {
  if (!target) return null;
  return (
    <div className="ds-modal-overlay" onClick={onClose}>
      <div
        className="ds-modal ds-modal--sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="anamnese-delete-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ds-modal__header">
          <h2 id="anamnese-delete-title" className="ds-modal__title">
            Confirmar Exclusão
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
          <p className="anamnese-modal-desc">
            Tem certeza que deseja excluir o modelo "{target.title}"? Esta ação não
            pode ser desfeita.
          </p>
        </div>
        <div className="ds-modal__footer">
          <button className="ds-btn ds-btn--secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="ds-btn ds-btn--danger" onClick={onConfirm}>
            Excluir
          </button>
        </div>
      </div>
    </div>
  );
};

function AnamnesePage() {
  const navigate = useNavigate();

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const token = localStorage.getItem("authToken");
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const response = await axios.get(`${API_BASE_URL}/anamnese/templates`, config);
      setTemplates(response.data || []);
    } catch (error) {
      console.error("Erro ao carregar templates de anamnese:", error);
    } finally {
      setLoading(false);
    }
  };

  const filtered = templates.filter((t) =>
    t.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
  };

  const openDeleteModal = (template) => {
    setDeleteError("");
    setDeleteTarget({ id: template.id, title: template.title });
  };

  const closeDeleteModal = () => {
    setDeleteTarget(null);
    setDeleteError("");
  };

  const confirmDelete = async () => {
    try {
      const token = localStorage.getItem("authToken");
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.delete(
        `${API_BASE_URL}/anamnese/templates/${deleteTarget.id}`,
        config
      );
      setTemplates((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      closeDeleteModal();
    } catch (error) {
      const errCode = error.response?.data?.error;
      if (errCode === "TEMPLATE_HAS_RESPONSES") {
        setDeleteError(
          "Este modelo já possui respostas vinculadas e não pode ser excluído."
        );
      } else {
        setDeleteError("Erro ao excluir o modelo. Tente novamente.");
      }
    }
  };

  return (
    <div className="ds-page anamnese-page">
      <Navbar activePage="anamnese" />

      <main className="ds-container">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Modelos de Anamnese</h1>
            <p className="ds-page-header__subtitle">
              Crie e gerencie seus próprios formulários personalizados
            </p>
          </div>
          <div className="ds-page-header__actions">
            <button
              className="ds-btn ds-btn--primary"
              onClick={() => navigate("/anamnese/criar")}
            >
              + Criar novo modelo
            </button>
          </div>
        </header>

        <div className="anamnese-search-wrapper">
          <input
            type="text"
            className="anamnese-search-input"
            placeholder="Buscar modelo..."
            aria-label="Buscar modelo"
            value={searchTerm}
            onChange={handleSearchChange}
          />
        </div>

        {loading ? (
          <div className="ds-empty">
            <p className="ds-empty__text">Carregando...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="ds-empty">
            <p className="ds-empty__text">Nenhum modelo encontrado.</p>
          </div>
        ) : (
          <>
            <div className="ds-grid ds-grid--2">
              {paginated.map((template) => (
                <article key={template.id} className="ds-card anamnese-card">
                  <div className="anamnese-card-top">
                    <img
                      src={iconDocumento}
                      alt="Documento"
                      className="anamnese-card-icon"
                    />
                    <div className="anamnese-card-info">
                      <h3 className="anamnese-card-title">{template.title}</h3>
                      {template.description && (
                        <p className="anamnese-card-desc">
                          {template.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="anamnese-card-footer">
                    <div className="anamnese-card-meta">
                      <span className="anamnese-meta-item">
                        <span className="anamnese-meta-label">Perguntas</span>
                        <strong>{template.questions?.length ?? 0}</strong>
                      </span>
                      <span className="anamnese-meta-item">
                        <span className="anamnese-meta-label">Última Edição</span>
                        <strong>{formatDate(template.createdAt)}</strong>
                      </span>
                    </div>
                    <div className="anamnese-card-actions">
                      <button
                        className="ds-btn ds-btn--secondary ds-btn--icon"
                        title="Editar"
                        aria-label="Editar"
                        onClick={() =>
                          navigate("/anamnese/editar", {
                            state: { templateId: template.id },
                          })
                        }
                      >
                        <img src={iconEdit} alt="" className="anamnese-btn-img" />
                      </button>
                      <button
                        className="ds-btn ds-btn--danger-soft ds-btn--icon"
                        title="Excluir"
                        aria-label="Excluir"
                        onClick={() => openDeleteModal(template)}
                      >
                        <img
                          src={iconTrash}
                          alt=""
                          className="anamnese-btn-img anamnese-btn-img--danger"
                        />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {totalPages > 1 && (
              <PageTurner
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            )}
          </>
        )}
      </main>

      <DeleteModal
        target={deleteTarget}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
      />
      {deleteError && (
        <div className="anamnese-delete-error" role="alert">
          {deleteError}
        </div>
      )}
    </div>
  );
}

export default AnamnesePage;
