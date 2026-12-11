import React, { useCallback, useEffect, useState } from "react";
import "./style.css";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import iconDoubleCard from "../../assets/images/iconDoublecard.png";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import SearchBar from "../../components/ui/SearchBar/Search";
import PageTurner from "../../components/ui/PageTurner";
import Modal from "../../components/ui/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { messageFor } from "../../api/client";
import { deleteGroup, listMyGroups } from "../../api/content";
import { CATEGORY_LABELS, CONTENT_ERROR_FALLBACKS } from "../../features/activities/taskUtils";
import GroupForm from "../../features/activities/content/GroupForm";

const TrashIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M5 6H19L18.1245 19.133C18.0544 20.1836 17.1818 21 16.1289 21H7.87111C6.81818 21 5.94558 20.1836 5.87554 19.133L5 6Z" stroke="currentColor" strokeWidth="2"/>
    <path d="M9 6V3H15V6" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
    <path d="M3 6H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <path d="M10 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <path d="M14 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const itemsPerPage = 4;

function ManageGroupPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [editing, setEditing] = useState(null); // group being edited in the modal

  const fetchGroups = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      setGroups(await listMyGroups());
    } catch (error) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  // Resetar a paginação quando o termo de busca mudar
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const requestDeleteGroup = async (e, group) => {
    e.stopPropagation();
    const ok = await confirm({
      title: `Excluir ${group.name}?`,
      message: "As atividades continuam no banco.",
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteGroup(group.id);
      setGroups((prev) => prev.filter((g) => g.id !== group.id));
      toast.success("Grupo excluído.");
    } catch (error) {
      toast.error(
        messageFor(error, { ...CONTENT_ERROR_FALLBACKS, default: "Não foi possível excluir o grupo." })
      );
      fetchGroups();
    }
  };

  // --- LÓGICA DE FILTRAGEM E PAGINAÇÃO ---
  const term = searchTerm.toLowerCase();
  const filteredGroups = groups.filter((group) => (group.name || "").toLowerCase().includes(term));

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentGroups = filteredGroups.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredGroups.length / itemsPerPage);

  return (
    <div className="ds-page mgrp-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow mgrp-container">
        <header className="ds-page-header mgrp-header">
          <div className="ds-page-header__text mgrp-topbar">
            <button
              type="button"
              className="ds-back-btn"
              aria-label="Voltar"
              onClick={() => navigate("/activitiesMain")}
            >
              <BackArrowIcon />
            </button>
            <div className="mgrp-titles">
              <h1 className="ds-page-header__title">Grupo de atividades</h1>
              <p className="ds-page-header__subtitle">Gerencie os grupos de atividades</p>
            </div>
          </div>

          <div className="ds-page-header__actions mgrp-actions">
            <SearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm} placeholder="Pesquisar..." />

            <button type="button" className="ds-btn ds-btn--primary" onClick={() => navigate("/GroupActivities")}>
              Novo Grupo
            </button>
          </div>
        </header>

        <section className="ds-card mgrp-list-card">
          {loading ? (
            <LoadingState message="Carregando grupos..." />
          ) : loadError ? (
            <ErrorState message="Não foi possível carregar os grupos." onRetry={fetchGroups} />
          ) : filteredGroups.length === 0 ? (
            <EmptyState
              title="Nenhum grupo encontrado."
              text={groups.length === 0 ? "Crie um grupo para organizar suas atividades." : undefined}
            />
          ) : (
            <div className="mgrp-list">
              {currentGroups.map((group) => (
                <div className="mgrp-row" key={group.id}>
                  <button type="button" className="mgrp-row-main" onClick={() => setEditing(group)}>
                    <span className="mgrp-row-icon"><img src={iconDoubleCard} alt="" /></span>
                    <span className="mgrp-row-text">
                      <span className="mgrp-row-title">{group.name}</span>
                      <span className="ds-badge mgrp-row-badge">
                        {CATEGORY_LABELS[group.category] || group.category}
                      </span>
                    </span>
                    <span className="mgrp-row-chevron" aria-hidden="true">›</span>
                  </button>

                  <button
                    type="button"
                    className="ds-btn ds-btn--ghost ds-btn--icon mgrp-row-delete"
                    onClick={(e) => requestDeleteGroup(e, group)}
                    title="Excluir grupo"
                    aria-label={`Excluir ${group.name}`}
                  >
                    <TrashIcon />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="mgrp-pager">
          <PageTurner currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
        </div>
      </main>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Editar Grupo" size="lg">
        {editing && (
          <GroupForm
            group={editing}
            variant="modal"
            idPrefix="mgrp-edit"
            onCancel={() => setEditing(null)}
            onSaved={(updated) => {
              setGroups((prev) => prev.map((g) => (g.id === updated.id ? { ...g, ...updated } : g)));
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}

export default ManageGroupPage;
