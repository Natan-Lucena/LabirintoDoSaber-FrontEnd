import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner/index.js";
import iconDocumento from "../../assets/images/icon-documento.png";
import iconEdit from "../../assets/images/edit.png";
import iconTrash from "../../assets/images/trash.png";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { listAnamneseTemplates, deleteAnamneseTemplate } from "../../api/anamnese";
import { messageFor } from "../../api/client";

const ITEMS_PER_PAGE = 4;

function formatDate(isoString) {
  if (!isoString) return "";
  return new Date(isoString).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function AnamnesePage() {
  const navigate = useNavigate();

  const toast = useToast();
  const confirm = useConfirm();

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      setTemplates(await listAnamneseTemplates());
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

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

  const handleDelete = async (template) => {
    const ok = await confirm({
      title: "Excluir modelo?",
      message: `Tem certeza que deseja excluir o modelo "${template.title}"? Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteAnamneseTemplate(template.id);
      setTemplates((prev) => prev.filter((t) => t.id !== template.id));
      toast.success("Modelo excluído");
    } catch (error) {
      toast.error(
        messageFor(error, {
          TEMPLATE_HAS_RESPONSES:
            "Este modelo já possui respostas vinculadas e não pode ser excluído.",
          403: "Você não tem acesso a este modelo.",
          default: "Erro ao excluir o modelo. Tente novamente.",
        })
      );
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
          <LoadingState message="Carregando..." />
        ) : loadFailed ? (
          <ErrorState
            title="Não foi possível carregar os modelos."
            onRetry={fetchTemplates}
          />
        ) : templates.length === 0 ? (
          <EmptyState
            title="Nenhum modelo de anamnese"
            actions={
              <button
                type="button"
                className="ds-btn ds-btn--primary"
                onClick={() => navigate("/anamnese/criar")}
              >
                Criar modelo
              </button>
            }
          />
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
                        onClick={() => handleDelete(template)}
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

    </div>
  );
}

export default AnamnesePage;
