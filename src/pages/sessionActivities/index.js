import React, { useState, useEffect } from "react";
import "./style.css";
import axios from "axios";
import iconActivity from "../../assets/images/iconActivitie.png";
import SearchBar from "../../components/ui/SearchBar/Search";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner";
import SessionFlowHeader from "../session/SessionFlowHeader";
function SessionActivitiesPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const { studentId, sessionName } = location.state || {};

  const [activities, setActivities] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);

  const [selectedActivity, setSelectedActivity] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;

  const categoryMap = {
    reading: "Vocabulário & Leitura",
    writing: "Escrita",
    vocabulary: "Vocabulário",
    comprehension: "Compreensão, Leitura & Vocabulário",
    general: "Geral",
  };

  useEffect(() => {
    if (!studentId || !sessionName) {
      console.warn("Dados da sessão ausentes.");
    }
  }, [studentId, sessionName]);

  useEffect(() => {
    const fetchActivities = async () => {
      try {
        const token = localStorage.getItem("authToken");
        if (!token) {
          // tratar ausência de token aqui, se necessário
        }
        const config = {
          headers: { Authorization: `Bearer ${token}` },
        };

        const response = await axios.get(
          `${process.env.REACT_APP_API_BASE_URL}/task`,
          config
        );

        const formattedData = response.data.map((task) => ({
          id: task.id,
          name: task.prompt || "Atividade sem título",
          category: task.category || "general",
          originalData: task,
        }));

        setActivities(formattedData);
        setLoading(false);
      } catch (error) {
        console.error("Erro ao buscar atividades:", error);
        setLoading(false);
      }
    };

    fetchActivities();
  }, [navigate]);

  const handleActivitySelection = (activity) => {
    if (selectedActivity && selectedActivity.id === activity.id) {
      setSelectedActivity(null);
    } else {
      setSelectedActivity(activity);
    }
  };

  const handleStartSession = async () => {
    // 1. Validações Iniciais
    if (!selectedActivity) {
      alert("Selecione uma atividade.");
      return;
    }

    if (!studentId) {
      alert("Erro: Nenhum aluno identificado. Volte e selecione o aluno.");
      return;
    }

    setIsStarting(true);

    try {
      const token = localStorage.getItem("authToken");

      // 2. Monta o Payload para a rota /start
      // Geralmente essa rota espera receber quem é o aluno e qual é a tarefa
      const payload = {
        studentId: studentId,
        name: sessionName,
        taskId: selectedActivity.id,
        // Se o backend exigir notebookId mesmo que nulo, descomente abaixo:
        // notebookId: null
      };

      console.log("Iniciando sessão em /start com:", payload);

      // 3. Chamada POST para a rota CORRETA
      const response = await axios.post(
        `${process.env.REACT_APP_API_BASE_URL}/task-notebook-session/start`,
        payload,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      console.log("Resposta do servidor:", response.data);

      // 4. Extrai o sessionId da resposta
      // Verifica se o backend devolve { sessionId: "..." } ou o objeto completo da sessão
      const realSessionId = response.data.sessionId || response.data.id;

      if (!realSessionId) {
        throw new Error("ID da sessão não foi retornado pelo servidor.");
      }

      // 5. Navega para a tela de execução com o ID VÁLIDO
      navigate(`/sessionInit`, {
        state: {
          sessionId: realSessionId, // UUID vindo do banco
          studentId: studentId,
          itemType: "activity",
          task: selectedActivity.originalData,
        },
      });
    } catch (error) {
      console.error("❌ Erro ao iniciar sessão:", error);

      if (error.response) {
        // Mostra erro detalhado se o servidor recusar (ex: aluno não encontrado, task inválida)
        alert(
          `Erro ao iniciar: ${error.response.status} - ${JSON.stringify(
            error.response.data
          )}`
        );
      } else {
        alert("Erro de conexão. Verifique sua internet.");
      }
    } finally {
      setIsStarting(false);
    }
  };

  const handleFilterAction = () => {
    console.log("Abrir Filtro de Atividades");
  };

  const filteredActivities = activities.filter(
    (activity) =>
      activity.name &&
      activity.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredActivities.slice(
    indexOfFirstItem,
    indexOfLastItem
  );
  const totalPages = Math.ceil(filteredActivities.length / itemsPerPage);

  return (
    <div className="ds-page sflow-page sact-page">
      <Navbar activePage="activities" />
      <main className="ds-container ds-container--narrow sflow-main">
        <SessionFlowHeader
          step={4}
          title="Selecione a atividade desejada"
          back={{ href: "/sessionType" }}
        >
          <SearchBar
            searchTerm={searchTerm}
            setSearchTerm={(value) => {
              setSearchTerm(value);
              setCurrentPage(1);
            }}
            placeholder="Buscar atividade..."
            onFilterClick={handleFilterAction}
          />
        </SessionFlowHeader>

        <div className="sflow-body">
          {loading ? (
            <p className="sflow-status">Carregando atividades...</p>
          ) : currentItems.length > 0 ? (
            <ul className="sflow-list">
              {currentItems.map((activity) => {
                const isSelected =
                  selectedActivity && selectedActivity.id === activity.id;

                return (
                  <li key={activity.id}>
                    <button
                      type="button"
                      className={`sflow-option${isSelected ? " is-selected" : ""}`}
                      aria-pressed={!!isSelected}
                      onClick={() => handleActivitySelection(activity)}
                    >
                      <span className="sflow-option__media">
                        <img src={iconActivity} alt="" />
                      </span>
                      <span className="sflow-option__body">
                        <span className="sflow-option__title">{activity.name}</span>
                        <span className="ds-badge">
                          {categoryMap[activity.category] || activity.category}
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
                ? "Nenhuma atividade encontrada."
                : "Nenhuma atividade disponível."}
            </p>
          )}

          {!loading && filteredActivities.length > 0 && (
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
          {selectedActivity && (
            <span className="sflow-action-bar__summary">{selectedActivity.name}</span>
          )}
          <button
            type="button"
            className="ds-btn ds-btn--primary ds-btn--lg"
            onClick={handleStartSession}
            disabled={!selectedActivity || isStarting}
          >
            {isStarting ? "Iniciando..." : "Iniciar Sessão"}
          </button>
        </div>
      </main>
    </div>
  );
}

export default SessionActivitiesPage;
