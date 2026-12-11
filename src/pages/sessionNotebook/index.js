import React, { useState, useEffect } from "react";
import "./style.css";
import axios from "axios";
import iconCard from "../../assets/images/caderneta.png";
import SearchBar from "../../components/ui/SearchBar/Search";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner";
import SessionFlowHeader from "../session/SessionFlowHeader";
function SessionNotebookPage() {
  const navigate = useNavigate();
  const location = useLocation();

  // 1. RECUPERANDO DADOS DO FLUXO
  const { studentId, sessionName } = location.state || {};

  // Estados
  const [notebooks, setNotebooks] = useState([]);
  const [allTasks, setAllTasks] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);

  // Seleção
  const [selectedNotebook, setSelectedNotebook] = useState(null);

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;

  const categoryMap = {
    reading: "Vocabulário & Leitura",
    writing: "Escrita",
    vocabulary: "Vocabulário",
    comprehension: "Compreensão, Leitura & Vocabulário",
    general: "Geral",
  };

  // Segurança
  useEffect(() => {
    if (!studentId || !sessionName) {
      console.warn("Dados da sessão perdidos (studentId/sessionName).");
    }
  }, [studentId, sessionName]);

  // --- FETCH DATA ---
  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem("authToken");
        if (!token) {
          navigate("/");
          return;
        }

        const config = { headers: { Authorization: `Bearer ${token}` } };

        // Busca Cadernos e Tarefas
        const [notebooksResponse, tasksResponse] = await Promise.all([
          axios.get(
            `${process.env.REACT_APP_API_BASE_URL}/task-notebook/`,
            config
          ),
          axios.get(`${process.env.REACT_APP_API_BASE_URL}/task/`, config),
        ]);

        // Mapeamento correto inspirado no seu NotebookDetailsPage
        const formattedNotebooks = notebooksResponse.data.map((item) => {
          // O objeto real do caderno pode estar em 'item.notebook' ou ser o próprio 'item'
          const coreData = item.notebook ? item.notebook : item;

          return {
            id: coreData.id || coreData._id,
            name: coreData.description || coreData.name || "Caderno sem nome",
            category: coreData.category || "general",

            // IMPORTANTE: Trazemos os dados crus para processar no Start
            // Se tiver taskGroups (vindo da raiz do item), guardamos.
            // Se tiver tasksIds (vindo do coreData), guardamos.
            taskGroups: item.taskGroups || [],
            tasksIds: coreData.tasksIds || coreData.tasks || [],

            originalData: item,
          };
        });

        setNotebooks(formattedNotebooks);

        if (Array.isArray(tasksResponse.data)) {
          setAllTasks(tasksResponse.data);
        }

        setLoading(false);
      } catch (error) {
        console.error("Erro ao buscar dados:", error);
        setLoading(false);
      }
    };

    fetchData();
  }, [navigate]);

  const handleNotebookSelection = (notebook) => {
    if (selectedNotebook && selectedNotebook.id === notebook.id) {
      setSelectedNotebook(null);
    } else {
      setSelectedNotebook(notebook);
    }
  };

  // --- START SESSION (A CORREÇÃO ESTÁ AQUI) ---
  const handleStartSession = async () => {
    if (!selectedNotebook) {
      alert("Por favor, selecione um caderno.");
      return;
    }

    if (!studentId) {
      alert("Erro: Dados do aluno perdidos. Reinicie o fluxo.");
      return;
    }

    setIsStarting(true);

    // 1. EXTRAÇÃO INTELIGENTE DAS TAREFAS
    // Verificamos se o caderno tem GRUPOS ou TAREFAS DIRETAS
    let targetTasksIds = [];

    if (selectedNotebook.taskGroups && selectedNotebook.taskGroups.length > 0) {
      // CASO 1: O caderno é feito de grupos.
      // Precisamos pegar todas as tarefas de todos os grupos e juntar numa lista só.
      console.log("Caderno com Grupos detectado.");
      selectedNotebook.taskGroups.forEach((group) => {
        if (group.tasksIds && Array.isArray(group.tasksIds)) {
          targetTasksIds = [...targetTasksIds, ...group.tasksIds];
        }
      });
    } else {
      // CASO 2: O caderno tem tarefas diretas.
      console.log("Caderno com Tarefas Diretas detectado.");
      targetTasksIds = selectedNotebook.tasksIds || [];
    }

    if (targetTasksIds.length === 0) {
      alert(
        "Este caderno está vazio (não contém grupos com atividades nem atividades soltas)."
      );
      setIsStarting(false);
      return;
    }

    // 2. RESOLUÇÃO (IDs -> Objetos)
    const resolvedTasks = targetTasksIds
      .map((item) => {
        // Busca a tarefa completa na lista global
        const originalTask =
          typeof item === "object"
            ? item
            : allTasks.find((t) => t.id === item || t._id === item);

        if (!originalTask) return undefined;

        return {
          ...originalTask,
          // Normaliza ID e Alternativas para o SessionInit não travar
          id: originalTask._id || originalTask.id,
          alternatives: (
            originalTask.alternatives ||
            originalTask.options ||
            []
          ).map((opt, index) => ({
            ...opt,
            id: opt._id || opt.id || String(index),
            text: opt.text || opt.label || "Opção",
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

      const payload = {
        studentId: studentId,
        name: sessionName,
        notebookId: selectedNotebook.id,
      };

      console.log("Iniciando sessão de CADERNO:", payload);

      const response = await axios.post(
        `${process.env.REACT_APP_API_BASE_URL}/task-notebook-session/start`,
        payload,
        config
      );

      const sessionId = response.data.sessionId || response.data.id;

      // Envia o array 'resolvedTasks' que montamos a partir dos grupos/tarefas
      navigate(`/sessionInit`, {
        state: {
          sessionId: sessionId,
          studentId: studentId,
          itemType: "notebook",
          groupName: selectedNotebook.name,
          tasks: resolvedTasks,
        },
      });
    } catch (error) {
      console.error("Erro ao iniciar sessão:", error);
      alert("Não foi possível iniciar a sessão. Verifique a conexão.");
    } finally {
      setIsStarting(false);
    }
  };

  const handleFilterAction = () => {
    console.log("Abrir Filtro");
  };

  const filteredNotebooks = notebooks.filter(
    (notebook) =>
      notebook.name &&
      notebook.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredNotebooks.slice(
    indexOfFirstItem,
    indexOfLastItem
  );
  const totalPages = Math.ceil(filteredNotebooks.length / itemsPerPage);

  return (
    <div className="ds-page sflow-page snb-page">
      <Navbar activePage="activities" />
      <main className="ds-container ds-container--narrow sflow-main">
        <SessionFlowHeader
          step={4}
          title="Selecione o caderno desejado"
          back={{ href: "/sessionType" }}
        >
          <SearchBar
            searchTerm={searchTerm}
            setSearchTerm={(value) => {
              setSearchTerm(value);
              setCurrentPage(1);
            }}
            placeholder="Buscar caderno..."
            onFilterClick={handleFilterAction}
          />
        </SessionFlowHeader>

        <div className="sflow-body">
          {loading ? (
            <p className="sflow-status">Carregando cadernos...</p>
          ) : currentItems.length > 0 ? (
            <ul className="sflow-list">
              {currentItems.map((notebook) => {
                const isSelected =
                  selectedNotebook && selectedNotebook.id === notebook.id;

                return (
                  <li key={notebook.id}>
                    <button
                      type="button"
                      className={`sflow-option${isSelected ? " is-selected" : ""}`}
                      aria-pressed={!!isSelected}
                      onClick={() => handleNotebookSelection(notebook)}
                    >
                      <span className="sflow-option__media">
                        <img src={iconCard} alt="" />
                      </span>
                      <span className="sflow-option__body">
                        <span className="sflow-option__title">{notebook.name}</span>
                        <span className="ds-badge">
                          {categoryMap[notebook.category] || notebook.category}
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
                ? "Nenhum caderno encontrado."
                : "Nenhum caderno disponível."}
            </p>
          )}

          {!loading && filteredNotebooks.length > 0 && (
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
          {selectedNotebook && (
            <span className="sflow-action-bar__summary">{selectedNotebook.name}</span>
          )}
          <button
            type="button"
            className="ds-btn ds-btn--primary ds-btn--lg"
            onClick={handleStartSession}
            disabled={!selectedNotebook || isStarting}
          >
            {isStarting ? "Iniciando..." : "Iniciar Sessão"}
          </button>
        </div>
      </main>
    </div>
  );
}

export default SessionNotebookPage;
