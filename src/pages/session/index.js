import React, { useState, useEffect } from "react";
import axios from "axios"; // Importando axios igual na Home
import "./style.css";
import patientAvatar from "../../assets/images/icon_random.png";
import SearchBar from "../../components/ui/SearchBar/Search";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner";
import SessionFlowHeader from "./SessionFlowHeader";
function SessionPage() {
  const navigate = useNavigate();

  // Estados
  const [searchTerm, setSearchTerm] = useState("");
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 3;

  // --- BUSCA DE DADOS (CORRIGIDA COM TOKEN) ---
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        // 1. Pega o token salvo (Igual na Home)
        const token = localStorage.getItem("authToken");

        if (!token) {
          console.error("Token não encontrado");
          navigate("/"); // Redireciona se não tiver token
          return;
        }

        const config = {
          headers: { Authorization: `Bearer ${token}` },
        };

        // 2. Faz a chamada com Axios passando o config
        const response = await axios.get(
          `${process.env.REACT_APP_API_BASE_URL}/student/`,
          config
        );

        // 3. Formata os dados
        const formattedData = response.data.map((student) => ({
          id: student.id,
          name: student.name,
          age: student.age,
          photoUrl: student.photoUrl,
          status:
            student.learningTopics && student.learningTopics.length > 0
              ? student.learningTopics[0]
              : "Geral",
        }));

        // Ordenar por nome (opcional, mas ajuda na busca)
        formattedData.sort((a, b) => a.name.localeCompare(b.name));

        setPatients(formattedData);
        setLoading(false);
      } catch (error) {
        console.error("Erro ao buscar alunos:", error);
        // Se der erro de autorização (401), joga pro login igual na Home
        if (error.response && error.response.status === 401) {
          alert("Sessão expirada.");
          navigate("/");
        }
        setLoading(false);
      }
    };

    fetchStudents();
  }, [navigate]);

  const handleFilterAction = () => {
    console.log("Filtros...");
  };

  const handlePatientClick = (patientId) => {
    const nextScreenPath = `/sessionTitle`;
    navigate(nextScreenPath, { state: { studentId: patientId } });
  };

  // --- LÓGICA DE FILTRO E PAGINAÇÃO ---

  // 1. Filtra
  const filteredPatients = patients.filter((patient) =>
    patient.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // 2. Pagina
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredPatients.slice(
    indexOfFirstItem,
    indexOfLastItem
  );
  const totalPages = Math.ceil(filteredPatients.length / itemsPerPage);

  return (
    <div className="ds-page sflow-page sess-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow sflow-main">
        <SessionFlowHeader
          step={1}
          title="Sessão de atendimento"
          subtitle="Selecione o paciente que realizará a sessão"
          back={{ href: "/Home" }}
        >
          <SearchBar
            searchTerm={searchTerm}
            setSearchTerm={(value) => {
              setSearchTerm(value);
              setCurrentPage(1);
            }}
            placeholder="Selecione o paciente..."
            onFilterClick={handleFilterAction}
          />
        </SessionFlowHeader>

        <div className="sflow-body">
          {loading ? (
            <p className="sflow-status">Carregando alunos...</p>
          ) : currentItems.length > 0 ? (
            <ul className="sflow-list">
              {currentItems.map((patient) => (
                <li key={patient.id}>
                  <button
                    type="button"
                    className="sflow-option"
                    onClick={() => handlePatientClick(patient.id)}
                  >
                    <span className="sflow-option__media sflow-option__media--avatar">
                      <img
                        src={patient.photoUrl || patientAvatar}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.src = patientAvatar;
                        }}
                      />
                    </span>
                    <span className="sflow-option__body">
                      <span className="sflow-option__title">{patient.name}</span>
                      <span className="sflow-option__meta">{patient.age} anos</span>
                      <span className="ds-badge">{patient.status}</span>
                    </span>
                    <svg
                      className="sflow-option__chevron"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sflow-status">
              {searchTerm
                ? "Nenhum aluno encontrado com esse nome."
                : "Nenhum aluno cadastrado."}
            </p>
          )}

          {!loading && filteredPatients.length > 0 && (
            <div className="sflow-pager">
              <PageTurner
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default SessionPage;
