import React, { useCallback, useEffect, useState } from "react";
import "./style.css";
import iconDoubleCard from "../../assets/images/iconDoublecard.png";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { useSession } from "../../auth/SessionProvider";
import { messageFor } from "../../api/client";
import { getNotebook, listMyGroups, updateNotebook } from "../../api/content";
import {
  CATEGORY_LABELS,
  CONTENT_ERROR_FALLBACKS,
  isNotebookOwner,
} from "../../features/activities/taskUtils";

const PlusIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 5V19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const CheckIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function GroupSelectPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { userId } = useSession();

  // navigate('/GroupSelect', { state: { notebookId, currentGroupIds } })
  const { notebookId, currentGroupIds = [] } = location.state || {};

  const [availableGroups, setAvailableGroups] = useState([]);
  const [notebookEntry, setNotebookEntry] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]); // só os NOVOS selecionados
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!notebookId) {
      toast.error("Caderno não identificado.");
      navigate("/activitiesMain", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notebookId, navigate]);

  const load = useCallback(async () => {
    if (!notebookId) return;
    setLoading(true);
    setLoadError(false);
    try {
      const [groups, entry] = await Promise.all([listMyGroups(), getNotebook(notebookId)]);
      setAvailableGroups(groups);
      setNotebookEntry(entry);
    } catch (err) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [notebookId]);

  useEffect(() => {
    load();
  }, [load]);

  const isAlreadyInNotebook = (id) => currentGroupIds.includes(id);
  const readOnly = Boolean(notebookEntry) && !isNotebookOwner(notebookEntry, userId);

  const toggleSelection = (groupId) => {
    if (isAlreadyInNotebook(groupId)) return;
    setMessage("");
    setSelectedIds((prev) =>
      prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]
    );
  };

  const goBack = () => navigate("/NotebookDetails", { state: { notebookId } });

  const handleSaveToNotebook = async () => {
    if (selectedIds.length === 0) {
      setMessage("Nenhum grupo novo selecionado.");
      return;
    }
    setMessage("");
    setSaving(true);
    try {
      const notebook = notebookEntry ? notebookEntry.notebook : null;
      const payload = {
        taskNotebookId: notebookId,
        taskGroupsIds: Array.from(new Set([...currentGroupIds, ...selectedIds])),
      };
      // Like the mobile app: send the notebook's own description/category unchanged.
      if (notebook) {
        payload.description = notebook.description;
        payload.category = notebook.category;
      }
      await updateNotebook(payload);
      toast.success("Grupos adicionados.");
      goBack();
    } catch (err) {
      setMessage(
        messageFor(err, { ...CONTENT_ERROR_FALLBACKS, default: "Não foi possível adicionar os grupos." })
      );
      setSaving(false);
    }
  };

  if (!notebookId) return null;

  return (
    <div className="ds-page gsel-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow gsel-container">
        <header className="ds-page-header gsel-header">
          <div className="ds-page-header__text gsel-topbar">
            <button type="button" className="ds-back-btn" aria-label="Voltar" onClick={goBack}>
              <BackArrowIcon />
            </button>
            <div>
              <h1 className="ds-page-header__title">Adicionar grupos</h1>
              <p className="ds-page-header__subtitle">Selecione os grupos para adicionar ao caderno</p>
            </div>
          </div>
        </header>

        {readOnly && (
          <div className="gsel-message" role="alert">
            Caderno de outro profissional: só quem o criou pode alterá-lo.
          </div>
        )}

        <section className="ds-card gsel-list-card">
          {loading ? (
            <LoadingState message="Carregando grupos..." />
          ) : loadError ? (
            <ErrorState message="Não foi possível carregar os grupos." onRetry={load} />
          ) : availableGroups.length === 0 ? (
            <EmptyState
              title="Você ainda não tem grupos"
              text="Crie um grupo para adicioná-lo ao caderno."
              actions={
                <button type="button" className="ds-btn ds-btn--secondary" onClick={() => navigate("/GroupActivities")}>
                  Criar grupo
                </button>
              }
            />
          ) : (
            <div className="gsel-list">
              {availableGroups.map((group) => {
                const isSelected = selectedIds.includes(group.id);
                const isOwned = isAlreadyInNotebook(group.id);

                return (
                  <button
                    type="button"
                    key={group.id}
                    className={`gsel-row ${isSelected ? "is-selected" : ""} ${isOwned ? "is-owned" : ""}`}
                    onClick={() => toggleSelection(group.id)}
                    disabled={isOwned || readOnly}
                    aria-pressed={isSelected}
                    title={isOwned ? "Já no caderno" : "Adicionar este grupo"}
                  >
                    <span className="gsel-row-icon">
                      <img src={iconDoubleCard} alt="" />
                    </span>
                    <span className="gsel-row-text">
                      <span className="gsel-row-title">{group.name || "Sem Nome"}</span>
                      <span className="gsel-row-meta">
                        <span className="ds-badge">{CATEGORY_LABELS[group.category] || group.category}</span>
                        {isOwned && <span className="ds-badge ds-badge--neutral">Já adicionado</span>}
                      </span>
                    </span>
                    <span className="gsel-row-indicator" aria-hidden="true">
                      {isOwned || isSelected ? <CheckIcon /> : <PlusIcon />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {message && !readOnly && (
          <div className="gsel-message" role="alert">
            {message}
          </div>
        )}

        <div className="ds-action-bar gsel-action-bar">
          <button
            type="button"
            className="ds-btn ds-btn--primary ds-btn--lg gsel-save"
            onClick={handleSaveToNotebook}
            disabled={saving || loading || readOnly}
            aria-busy={saving}
          >
            {saving ? "Salvando..." : "Adicionar Grupos Selecionados"}
          </button>
        </div>
      </main>
    </div>
  );
}

export default GroupSelectPage;
