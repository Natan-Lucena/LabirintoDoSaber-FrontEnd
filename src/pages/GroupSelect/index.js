import React, { useState, useEffect } from "react";
import axios from "axios";
import "./style.css";
import iconDoubleCard from "../../assets/images/iconDoublecard.png";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";

// Ícone de Mais (+)
const PlusIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M12 5V19"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M5 12H19"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// Ícone de Check (para indicar selecionado)
const CheckIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M20 6L9 17L4 12"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function GroupSelectPage() {
  const navigate = useNavigate();
  const location = useLocation();

  // Recebe o ID do caderno e os grupos atuais (para não duplicar ou para manter o histórico)
  // Exemplo de chamada na página anterior: navigate('/GroupSelect', { state: { notebookId: '123', currentGroupIds: ['abc'] } })
  const { notebookId, currentGroupIds = [] } = location.state || {};

  const [availableGroups, setAvailableGroups] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]); // Apenas os NOVOS selecionados
  const [loading, setLoading] = useState(true);

  const categoryMap = {
    reading: "Leitura",
    writing: "Escrita",
    vocabulary: "Vocabulário",
    comprehension: "Compreensão",
  };

  // --- 1. BUSCAR TODOS OS GRUPOS DO EDUCADOR ---
  useEffect(() => {
    const fetchGroups = async () => {
      try {
        const token = localStorage.getItem("authToken");
        const config = { headers: { Authorization: `Bearer ${token}` } };

        const response = await axios.get(
          `${process.env.REACT_APP_API_BASE_URL}/task-group/list-by-educator`,
          config
        );

        // Filtra para não mostrar grupos que já estão no caderno (opcional, mas melhora a UX)
        // Se quiser mostrar todos e apenas marcar como "já adicionado", a lógica seria diferente.
        // Aqui vou mostrar todos, mas os que já estão no caderno virão desabilitados ou pré-marcados?
        // Vamos mostrar todos.
        setAvailableGroups(response.data || []);
        setLoading(false);
      } catch (error) {
        console.error("Erro ao buscar grupos:", error);
        setLoading(false);
      }
    };

    if (!notebookId) {
      alert("ID do caderno não identificado. Retornando...");
      navigate(-1);
      return;
    }

    fetchGroups();
  }, [notebookId, navigate]);

  // --- 2. SELECIONAR / DESELECIONAR GRUPO ---
  const toggleSelection = (groupId) => {
    // Se o grupo já faz parte do caderno original, ignoramos ou avisamos (opcional)
    if (currentGroupIds.includes(groupId)) return;

    setSelectedIds((prev) => {
      if (prev.includes(groupId)) {
        return prev.filter((id) => id !== groupId); // Remove se já estava selecionado
      } else {
        return [...prev, groupId]; // Adiciona
      }
    });
  };

  // --- 3. SALVAR (ATUALIZAR CADERNO) ---
  const handleSaveToNotebook = async () => {
    if (selectedIds.length === 0) {
      alert("Nenhum grupo novo selecionado.");
      return;
    }

    try {
      const token = localStorage.getItem("authToken");
      const config = { headers: { Authorization: `Bearer ${token}` } };

      // O endpoint UPDATE substitui a lista de IDs? Geralmente sim.
      // Então enviamos: IDs Antigos + IDs Novos Selecionados
      const finalGroupIds = [...currentGroupIds, ...selectedIds];

      const payload = {
        taskNotebookId: notebookId,
        taskGroupsIds: finalGroupIds,
      };

      await axios.put(
        `${process.env.REACT_APP_API_BASE_URL}/task-notebook/update`,
        payload,
        config
      );

      alert("Grupos adicionados com sucesso!");
      // Volta para a tela do caderno
      navigate("/NotebookDetails", {
        state: { notebookId: notebookId },
      });
    } catch (error) {
      console.error("Erro ao atualizar caderno:", error);
      alert("Erro ao adicionar grupos ao caderno.");
    }
  };

  // Estilo para indicar visualmente que o item já está no caderno
  const isAlreadyInNotebook = (id) => currentGroupIds.includes(id);

  return (
    <div className="ds-page gsel-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow gsel-container">
        <header className="ds-page-header gsel-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Adicionar Atividades</h1>
            <p className="ds-page-header__subtitle">
              Selecione os grupos para adicionar ao caderno
            </p>
          </div>
        </header>

        <section className="ds-card gsel-list-card">
          {loading ? (
            <p className="gsel-status">Carregando grupos...</p>
          ) : (
            <div className="gsel-list">
              {availableGroups.map((group) => {
                const isSelected = selectedIds.includes(group.id);
                const isOwned = isAlreadyInNotebook(group.id);

                return (
                  <button
                    type="button"
                    key={group.id}
                    className={`gsel-row ${isSelected ? "is-selected" : ""} ${
                      isOwned ? "is-owned" : ""
                    }`}
                    onClick={() => !isOwned && toggleSelection(group.id)}
                    disabled={isOwned}
                    aria-pressed={isSelected}
                    title={isOwned ? "Já no caderno" : "Adicionar este grupo"}
                  >
                    <span className="gsel-row-icon">
                      <img src={iconDoubleCard} alt="" />
                    </span>
                    <span className="gsel-row-text">
                      <span className="gsel-row-title">
                        {group.name || "Sem Nome"}
                      </span>
                      <span className="gsel-row-meta">
                        <span className="ds-badge">
                          {categoryMap[group.category] || group.category}
                        </span>
                        {isOwned && (
                          <span className="ds-badge ds-badge--neutral">
                            (Já adicionado)
                          </span>
                        )}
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

        <div className="ds-action-bar gsel-action-bar">
          <button
            type="button"
            className="ds-btn ds-btn--primary ds-btn--lg gsel-save"
            onClick={handleSaveToNotebook}
          >
            Adicionar Grupos Selecionados
          </button>
        </div>
      </main>
    </div>
  );
}

export default GroupSelectPage;
