import React, { useState, useEffect } from "react";
import "./style.css";
import axios from "axios";
import iconDoubleCard from "../../assets/images/iconDoublecard.png";
import SearchBar from "../../components/ui/SearchBar/Search";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner";
import SessionFlowHeader from "../session/SessionFlowHeader";
function SessionGroupPage() {
  const navigate = useNavigate();
  const location = useLocation();

  // 1. RECUPERANDO DADOS DO FLUXO
  const { studentId, sessionName } = location.state || {};

  // Estados
  const [groups, setGroups] = useState([]);
  const [allTasks, setAllTasks] = useState([]); // NOVO: Guarda todas as tarefas para referência
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);

  // ESTADO DE SELEÇÃO ÚNICA
  const [selectedGroup, setSelectedGroup] = useState(null);

  // Estados de Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;

  const categoryMap = {
    reading: "Vocabulário & Leitura",
    writing: "Escrita",
    vocabulary: "Vocabulário",
    comprehension: "Compreensão, Leitura & Vocabulário",
    general: "Geral",
  };

  // --- VERIFICAÇÃO DE FLUXO ---
  useEffect(() => {
    if (!studentId || !sessionName) {
      console.warn("Dados de sessão perdidos (studentId/sessionName).");
    }
  }, [studentId, sessionName]);

  // --- INTEGRANDO A API (LISTAR GRUPOS E TAREFAS) ---
  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem("authToken");
        if (!token) {
          navigate("/");
          return;
        }
        const config = {
          headers: { Authorization: `Bearer ${token}` },
        };

        // Executa as duas requisições em paralelo
        const [groupsResponse, tasksResponse] = await Promise.all([
          axios.get(
            `${process.env.REACT_APP_API_BASE_URL}/task-group/list-by-educator`,
            config
          ),
          axios.get(`${process.env.REACT_APP_API_BASE_URL}/task/`, config),
        ]);

        setGroups(groupsResponse.data);

        // Salva todas as tarefas para podermos "traduzir" os IDs do grupo depois
        if (Array.isArray(tasksResponse.data)) {
          setAllTasks(tasksResponse.data);
        }

        setLoading(false);
      } catch (error) {
        console.error("Erro ao buscar dados:", error);
        if (error.response && error.response.status === 401) {
          navigate("/");
        }
        setLoading(false);
      }
    };

    fetchData();
  }, [navigate]);

  // Lógica de Seleção ÚNICA
  const handleGroupSelection = (group) => {
    if (selectedGroup && selectedGroup.id === group.id) {
      setSelectedGroup(null);
    } else {
      setSelectedGroup(group);
    }
  };

  // --- LÓGICA CORRIGIDA PARA HABILITAR O BOTÃO ---
  const handleStartSession = async () => {
    if (!selectedGroup) {
      alert("Selecione um grupo.");
      return;
    }

    // 1. Pega a lista crua de IDs ou Objetos
    const rawTasksOrIds = selectedGroup.tasksIds || selectedGroup.tasks || [];

    if (rawTasksOrIds.length === 0) {
      alert("Este grupo está vazio (sem atividades).");
      return;
    }

    setIsStarting(true);

    // 2. NORMALIZAÇÃO DE DADOS (A CORREÇÃO ESTÁ AQUI)
    const resolvedTasks = rawTasksOrIds
      .map((item) => {
        // Acha a tarefa original completa na lista global 'allTasks'
        // Verifica tanto pelo .id quanto pelo ._id para garantir
        const originalTask =
          typeof item === "object"
            ? item
            : allTasks.find((t) => t.id === item || t._id === item);

        if (!originalTask) return undefined;

        console.log(
          "Processando tarefa:",
          originalTask.prompt || originalTask.name
        );

        // Retorna um objeto limpo e formatado corretamente para o SessionInit
        return {
          ...originalTask,
          // Garante que o ID da tarefa seja o do banco (_id tem prioridade)
          id: originalTask._id || originalTask.id,

          // Mapeia as alternativas garantindo que o ID seja uma STRING VÁLIDA
          // Se o backend receber número (index), ele pode rejeitar.
          alternatives: (
            originalTask.alternatives ||
            originalTask.options ||
            []
          ).map((opt, index) => ({
            ...opt,
            // PRIORIDADE MÁXIMA PARA O _id do banco
            id: opt._id || opt.id || String(index),
            text: opt.text || opt.label || "Opção sem texto",
          })),
        };
      })
      .filter((task) => task !== undefined);

    if (resolvedTasks.length === 0) {
      alert("Erro: Não foi possível carregar os detalhes das atividades.");
      setIsStarting(false);
      return;
    }

    try {
      const token = localStorage.getItem("authToken");
      const config = { headers: { Authorization: `Bearer ${token}` } };

      // Payload para criar a sessão no banco
      const payload = {
        studentId: studentId,
        name: sessionName,
        taskGroupId: selectedGroup.id,
      };

      const response = await axios.post(
        `${process.env.REACT_APP_API_BASE_URL}/task-notebook-session/start`,
        payload,
        config
      );

      const realSessionId = response.data.sessionId || response.data.id;

      if (!realSessionId) {
        throw new Error("O servidor não retornou o ID da sessão.");
      }

      console.log("Sessão iniciada com tarefas:", resolvedTasks);

      // Navega para a tela de execução com tudo pronto
      navigate("/sessionInit", {
        state: {
          sessionId: realSessionId,
          studentId: studentId,
          itemType: "group",
          groupName: selectedGroup.name,
          tasks: resolvedTasks,
        },
      });
    } catch (error) {
      console.error("Erro ao iniciar sessão:", error);
      alert("Erro ao iniciar. Verifique o console para detalhes.");
    } finally {
      setIsStarting(false);
    }
  };
  // --- PAGINAÇÃO E FILTROS ---
  const filteredGroups = groups.filter(
    (group) =>
      group.name && group.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredGroups.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredGroups.length / itemsPerPage);

  return (
    <div className="ds-page sflow-page sgroup-page">
      <Navbar activePage="activities" />
      <main className="ds-container ds-container--narrow sflow-main">
        <SessionFlowHeader
          step={4}
          title="Selecione o grupo de atividade desejado"
          back={{ href: "/sessionType" }}
        >
          <SearchBar
            searchTerm={searchTerm}
            setSearchTerm={(value) => {
              setSearchTerm(value);
              setCurrentPage(1);
            }}
            placeholder="Buscar grupo..."
            onFilterClick={() => console.log("Abrir Filtro")}
          />
        </SessionFlowHeader>

        <div className="sflow-body">
          {loading ? (
            <p className="sflow-status">Carregando grupos...</p>
          ) : currentItems.length > 0 ? (
            <ul className="sflow-list">
              {currentItems.map((group) => {
                const isSelected =
                  selectedGroup && selectedGroup.id === group.id;

                return (
                  <li key={group.id}>
                    <button
                      type="button"
                      className={`sflow-option${isSelected ? " is-selected" : ""}`}
                      aria-pressed={!!isSelected}
                      onClick={() => handleGroupSelection(group)}
                    >
                      <span className="sflow-option__media">
                        <img src={iconDoubleCard} alt="" />
                      </span>
                      <span className="sflow-option__body">
                        <span className="sflow-option__title">{group.name}</span>
                        <span className="ds-badge">
                          {categoryMap[group.category] || group.category}
                        </span>
                      </span>
                      <span className="sflow-option__check" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20 6L9 17L4 12" />
                        </svg>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="sflow-status">
              {searchTerm
                ? "Nenhum grupo encontrado."
                : "Nenhum grupo disponível."}
            </p>
          )}

          {!loading && filteredGroups.length > 0 && (
            <div className="sflow-pager">
              <PageTurner
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </div>

        <div className="ds-action-bar sflow-action-bar">
          {selectedGroup && (
            <span className="sflow-action-bar__summary">{selectedGroup.name}</span>
          )}
          <button
            type="button"
            className="ds-btn ds-btn--primary ds-btn--lg"
            onClick={handleStartSession}
            disabled={!selectedGroup || isStarting}
          >
            {isStarting ? "Iniciando..." : "Iniciar Sessão"}
          </button>
        </div>
      </main>
    </div>
  );
}

export default SessionGroupPage;
