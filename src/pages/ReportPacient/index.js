import React, { useState, useEffect } from "react";
import "./styles.css";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";

import PageTurner from "../../components/ui/PageTurner/index.js";
import patientAvatar from "../../assets/images/icon_random.png";
import iconSeta from "../../assets/images/seta_icon.png";
import iconSession from "../../assets/images/icon_profile.png";
import SearchBar from "../../components/ui/SearchBar/Search";
import Navbar from "../../components/ui/NavBar/index.js";
import { BackChevronIcon } from "../../components/ui/BackIcons";
const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

const formatDate = (dateString) => {
    if (!dateString) return "Data desconhecida";
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR');
};

const formatSecondsToMinutes = (seconds) => {
    if (!seconds) return "0 min";
    const mins = Math.floor(seconds / 60);
    return `${mins} min`;
};

function ReportPacient() {
    const navigate = useNavigate();
    const location = useLocation();
    
    const { patientId } = location.state || {};

    const [searchTerm, setSearchTerm] = useState("");
    const [loading, setLoading] = useState(true);
    const [student, setStudent] = useState({ name: "Carregando...", age: "", level: "..." });
    const [studentPhotoUrl, setStudentPhotoUrl] = useState(""); // Adicionado para armazenar a foto do aluno
    const [sessions, setSessions] = useState([]);
    
    const [metrics, setMetrics] = useState({
        totalTime: 0,
        accuracy: 0,
        avgTimePerAnswer: 0,
        avgSessionTime: 0 // Adicionado inicialização
    });

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 3;

    useEffect(() => {
        console.log("--- ReportPacient: Iniciando ---");
        console.log("PatientID recebido:", patientId);

        if (!patientId) {
            alert("Erro: ID do aluno não encontrado.");
            navigate("/MainReport");
            return;
        }

        const fetchData = async () => {
            try {
                const token = localStorage.getItem("authToken");
                const config = { headers: { Authorization: `Bearer ${token}` } };

                // 1. Busca Dados do Aluno
                let studentData = { name: "Aluno", age: "?", level: "Em progresso", photoUrl: "" }; // Inicialização com photoUrl
                try {
                    const studentRes = await axios.get(`${API_BASE_URL}/student`, config);
                    const foundStudent = studentRes.data.find(s => s.id === patientId) || 
                                         (studentRes.data.students && studentRes.data.students.find(s => s.id === patientId));
                    
                    if (foundStudent) {
                        studentData = {
                            name: foundStudent.name,
                            age: foundStudent.age,
                            level: foundStudent.learningTopics?.[0] || "Geral",
                            photoUrl: foundStudent.photoUrl || ""  // Atribuindo a URL da foto do aluno
                        };
                    }
                } catch (err) {
                    console.warn("Erro ao buscar detalhes do aluno", err);
                }
                setStudent(studentData);
                setStudentPhotoUrl(studentData.photoUrl); // Atualiza o estado com a foto do aluno

                // 2. Busca Sessões do Aluno
                console.log(`Buscando sessões em: ${API_BASE_URL}/task-notebook-session/student/${patientId}`);
                const sessionsRes = await axios.get(`${API_BASE_URL}/task-notebook-session/student/${patientId}`, config);
                
                console.log("Resposta bruta da lista de sessões:", sessionsRes.data);

                const sessionsData = sessionsRes.data || [];
                const sortedSessions = sessionsData.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
                
                setSessions(sortedSessions);
                calculateMetrics(sortedSessions);
                setLoading(false);

            } catch (error) {
                console.error("Erro fatal ao carregar relatório do paciente:", error);
                setLoading(false);
            }
        };

        fetchData();
    }, [patientId, navigate]);

    const calculateMetrics = (sessionsList) => {
        if (!sessionsList.length) return;

        let totalCorrect = 0;
        let totalQuestions = 0;
        let totalTimeSeconds = 0;
        let totalAnswerTime = 0;

        sessionsList.forEach(session => {
            if (session.finishedAt && session.startedAt) {
                const start = new Date(session.startedAt);
                const end = new Date(session.finishedAt);
                totalTimeSeconds += (end - start) / 1000;
            }

            if (session.answers) {
                session.answers.forEach(ans => {
                    totalQuestions++;
                    if (ans.isCorrect) totalCorrect++;
                    totalAnswerTime += (ans.timeToAnswer || 0);
                });
            }
        });

        const accuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
        const avgTimeAnswer = totalQuestions > 0 ? (totalAnswerTime / totalQuestions) : 0;
        const avgSessionTime = sessionsList.length > 0 ? (totalTimeSeconds / sessionsList.length) : 0;

        setMetrics({
            accuracy: accuracy,
            avgSessionTime: avgSessionTime,
            avgTimePerAnswer: avgTimeAnswer
        });
    };

    const handleSessionClick = (session) => {
        const idToSend = session.sessionId || session.id;
        
        console.log("--- Clique na Sessão ---");
        console.log("Objeto sessão clicado:", session);
        console.log("ID extraído para envio:", idToSend);

        if (!idToSend) {
            alert("Erro: Sessão sem ID válido.");
            return;
        }

        navigate("/ReportSession", { state: { sessionId: idToSend } });
    };

    const filteredSessions = sessions.filter(s => 
        (s.sessionId && s.sessionId.toLowerCase().includes(searchTerm.toLowerCase())) ||
        formatDate(s.startedAt).includes(searchTerm)
    );

    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentSessions = filteredSessions.slice(indexOfFirstItem, indexOfLastItem);
    const totalPages = Math.ceil(filteredSessions.length / itemsPerPage);

    const changePage = (pageNumber) => {
        if (pageNumber >= 1 && pageNumber <= totalPages) {
            setCurrentPage(pageNumber);
        }
    };

    return (
        <div className="ds-page rp-page">
            <Navbar activePage="reports" />

            <main className="ds-container">
                <header className="ds-page-header">
                    <div className="ds-page-header__text">
                        <button type="button" className="ds-back-link" onClick={() => navigate(-1)}>
                            <BackChevronIcon />
              <span>Voltar</span>
                        </button>
                        <div className="rp-student">
                            <img src={studentPhotoUrl || patientAvatar} alt={student.name} className="rp-avatar" />
                            <div className="rp-student__text">
                                {loading ? (
                                    <h1 className="ds-page-header__title">Carregando...</h1>
                                ) : (
                                    <>
                                        <h1 className="ds-page-header__title">{student.name}</h1>
                                        <p className="ds-page-header__subtitle rp-student__meta">
                                            <span>{student.age} anos</span>
                                            <span className="ds-badge">{student.level}</span>
                                        </p>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="ds-page-header__actions">
                        <SearchBar
                            searchTerm={searchTerm}
                            setSearchTerm={setSearchTerm}
                            placeholder="Pesquisar sessão (Data)..."
                        />
                    </div>
                </header>

                <div className="ds-split">
                    <section className="ds-card rp-sessions">
                        <div className="ds-card__header">
                            <h2 className="ds-card__title">Sessões de atendimentos</h2>
                        </div>

                        {loading ? (
                            <p className="rp-empty">Carregando histórico...</p>
                        ) : currentSessions.length > 0 ? (
                            <div className="rp-sessions__list">
                                {currentSessions.map((session, index) => (
                                    <div
                                        key={session.sessionId || session.id || index}
                                        className="rp-session"
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => handleSessionClick(session)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                                e.preventDefault();
                                                handleSessionClick(session);
                                            }
                                        }}
                                    >
                                        <div className="rp-session__icon">
                                            <img src={iconSession} alt="Icone Sessão" className="rp-session__icon-img"/>
                                        </div>
                                        <div className="rp-session__info">
                                            <h3 className="rp-session__title">Sessão Realizada</h3>
                                            <p className="rp-session__meta">{formatDate(session.startedAt)} - {session.status === 'IN_PROGRESS' ? 'Em Andamento' : 'Finalizada'}</p>
                                            <small className="rp-session__id">ID: {session.sessionId || session.id}</small>
                                        </div>
                                        <img src={iconSeta} alt="Ver detalhes" className="rp-session__arrow" />
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="rp-empty">Nenhuma sessão encontrada para este aluno.</p>
                        )}

                        {!loading && filteredSessions.length > 0 && (
                            <PageTurner
                                currentPage={currentPage}
                                totalPages={totalPages}
                                onPageChange={changePage}
                            />
                        )}
                    </section>

                    <aside className="ds-card rp-metrics">
                        <div className="ds-card__header">
                            <h2 className="ds-card__title">Desempenho Geral</h2>
                        </div>
                        <div className="rp-metrics__grid">
                            <div className="rp-metric">
                                <span className="rp-metric__label">Tempo Médio Sessão</span>
                                <div className="rp-metric__value">{formatSecondsToMinutes(metrics.avgSessionTime)}</div>
                                <span className="rp-metric__sub">(Duração)</span>
                            </div>
                            <div className="rp-metric">
                                <span className="rp-metric__label">Porcentagem de acertos</span>
                                <div className={`rp-metric__value ${metrics.accuracy > 70 ? 'rp-metric__value--good' : 'rp-metric__value--warn'}`}>
                                    {metrics.accuracy}%
                                </div>
                                <span className="rp-metric__sub">(Precisão Geral)</span>
                            </div>
                            <div className="rp-metric">
                                <span className="rp-metric__label">Tempo por Resposta</span>
                                <div className="rp-metric__value">{Math.round(metrics.avgTimePerAnswer)} seg</div>
                                <span className="rp-metric__sub">(Média de raciocínio)</span>
                            </div>
                        </div>
                    </aside>
                </div>
            </main>
        </div>
    );
}

export default ReportPacient;
