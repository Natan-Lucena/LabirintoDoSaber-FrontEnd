import React, { useState, useEffect } from "react";
import axios from "axios";
import "./style.css";
import iconArrowLeft from "../../assets/images/seta_icon_esquerda.png";
import iconDoubleCard from "../../assets/images/iconDoublecard.png";
import iconActivitie from "../../assets/images/iconActivitie.png";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";

// --- 1. MODAL DE CONFIRMAÇÃO ---
const DeleteModal = ({ isOpen, onClose, onConfirm, message }) => {
    if (!isOpen) return null;

    return (
      <div className="ds-modal-overlay">
        <div className="ds-modal ds-modal--sm" role="dialog" aria-modal="true" aria-labelledby="nbd-delete-title">
          <div className="ds-modal__header">
            <h2 id="nbd-delete-title" className="ds-modal__title">Confirmação</h2>
            <button type="button" className="ds-modal__close" aria-label="Fechar" onClick={onClose}>&times;</button>
          </div>
          <div className="ds-modal__body">
            <p className="nbd-modal-text">{message || "Tem certeza que deseja realizar esta ação?"}</p>
          </div>
          <div className="ds-modal__footer">
            <button type="button" className="ds-btn ds-btn--secondary" onClick={onClose}>Cancelar</button>
            <button type="button" className="ds-btn ds-btn--danger" onClick={onConfirm}>Confirmar</button>
          </div>
        </div>
      </div>
    );
};

// --- 2. MODAL DE AVISO ---
const WarningModal = ({ isOpen, onClose, title, message }) => {
    if (!isOpen) return null;

    return (
        <div className="ds-modal-overlay">
            <div className="ds-modal ds-modal--sm" role="dialog" aria-modal="true" aria-labelledby="nbd-warning-title">
                <div className="ds-modal__header">
                    <h2 id="nbd-warning-title" className="ds-modal__title">{title}</h2>
                    <button type="button" className="ds-modal__close" aria-label="Fechar" onClick={onClose}>&times;</button>
                </div>
                <div className="ds-modal__body">
                    <p className="nbd-modal-text">{message}</p>
                </div>
                <div className="ds-modal__footer">
                    <button type="button" className="ds-btn ds-btn--primary" onClick={onClose}>OK</button>
                </div>
            </div>
        </div>
    );
};

// --- ÍCONE LIXEIRA ---
const TrashIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M5 6H19L18.1245 19.133C18.0544 20.1836 17.1818 21 16.1289 21H7.87111C6.81818 21 5.94558 20.1836 5.87554 19.133L5 6Z" stroke="currentColor" strokeWidth="2"/>
        <path d="M9 6V3H15V6" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
        <path d="M3 6H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M10 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M14 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    </svg>
);

function NotebookDetailsPage() {
    const navigate = useNavigate();
    const location = useLocation();

    // ID do caderno vindo da navegação
    const { notebookId } = location.state || {};

    // --- ESTADOS DE DADOS ---
    const [notebookName, setNotebookName] = useState("Carregando...");
    const [taskGroups, setTaskGroups] = useState([]); 
    const [allTasks, setAllTasks] = useState([]); 
    const [loading, setLoading] = useState(true);

    // --- ESTADOS DE UI (MODAIS) ---
    // 1. Modal de Detalhes do Grupo
    const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
    const [selectedGroup, setSelectedGroup] = useState(null);

    // 2. Modal de Confirmação (Delete)
    const [deleteModalState, setDeleteModalState] = useState({
        isOpen: false,
        groupId: null,
        message: ""
    });

    // 3. Modal de Aviso (Sucesso/Erro)
    const [warningModal, setWarningModal] = useState({ 
        isOpen: false, 
        title: "", 
        message: "", 
        onCloseAction: null
    });

    const categoryMap = {
        'reading': 'Leitura',
        'writing': 'Escrita',
        'vocabulary': 'Vocabulário',
        'comprehension': 'Compreensão'
    };

    // --- BUSCAR DADOS ---
    useEffect(() => {
        const fetchData = async () => {
            if (!notebookId) {
                alert("Erro: ID do caderno não informado.");
                navigate('/activitiesMain');
                return;
            }

            try {
                const token = localStorage.getItem('authToken');
                const config = { headers: { Authorization: `Bearer ${token}` } };

                const [notebooksResponse, tasksResponse] = await Promise.all([
                    axios.get(`${process.env.REACT_APP_API_BASE_URL}/task-notebook/`, config),
                    axios.get(`${process.env.REACT_APP_API_BASE_URL}/task/`, config)
                ]);
                
                if (Array.isArray(tasksResponse.data)) {
                    setAllTasks(tasksResponse.data);
                }

                const allNotebooks = notebooksResponse.data;
                const foundItem = allNotebooks.find(item => item.notebook.id === notebookId);

                if (foundItem) {
                    setNotebookName(foundItem.notebook.description || "Sem descrição");
                    setTaskGroups(foundItem.taskGroups || []);
                } else {
                    setNotebookName("Caderno não encontrado");
                }

                setLoading(false);

            } catch (error) {
                console.error("Erro ao buscar dados:", error);
                setLoading(false);
            }
        };

        fetchData();
    }, [notebookId, navigate]);


    // --- LÓGICA DO MODAL DE DETALHES ---
    const handleGroupClick = (group) => {
        setSelectedGroup(group);
        setIsDetailsModalOpen(true);
    };

    const closeDetailsModal = () => {
        setIsDetailsModalOpen(false);
        setSelectedGroup(null);
    };

    const getResolvedTasksForGroup = (group) => {
        if (!group || !group.tasksIds) return [];
        return group.tasksIds
            .map(id => allTasks.find(task => task.id === id))
            .filter(Boolean);
    };

    const handleEditActivityInModal = () => {
        console.log("Editar atividade clicada.");
    };

    // --- LÓGICA DE EXCLUSÃO ---
    const requestRemoveGroup = (e, groupIdToRemove) => {
        e.stopPropagation();
        
        const remainingGroups = taskGroups.filter(group => group.id !== groupIdToRemove);
        let msg = "Tem certeza que deseja remover este grupo do caderno?";
        
        if (remainingGroups.length === 0) {
            msg = "ATENÇÃO: Este é o único grupo do caderno. Ao removê-lo, o CADERNO INTEIRO será excluído. Deseja continuar?";
        }

        setDeleteModalState({
            isOpen: true,
            groupId: groupIdToRemove,
            message: msg
        });
    };

    const confirmRemoveGroup = async () => {
        const groupIdToRemove = deleteModalState.groupId;
        if (!groupIdToRemove) return;

        const token = localStorage.getItem('authToken');
        const config = { headers: { Authorization: `Bearer ${token}` } };

        const remainingGroups = taskGroups.filter(group => group.id !== groupIdToRemove);
        const remainingGroupIds = remainingGroups.map(group => group.id);

        try {
            // CENÁRIO 1: Caderno Vazio -> Deletar Caderno
            if (remainingGroups.length === 0) {
                await axios.delete(
                    `${process.env.REACT_APP_API_BASE_URL}/task-notebook/delete/${notebookId}`,
                    config
                );

                setDeleteModalState({ isOpen: false, groupId: null, message: "" });
                setWarningModal({
                    isOpen: true,
                    title: "Caderno Excluído",
                    message: "O caderno foi excluído pois ficou sem grupos.",
                    onCloseAction: () => navigate('/activitiesMain')
                });
            } 
            // CENÁRIO 2: Atualizar Caderno
            else {
                const payload = {
                    taskNotebookId: notebookId,
                    taskGroupsIds: remainingGroupIds 
                };

                await axios.put(
                    `${process.env.REACT_APP_API_BASE_URL}/task-notebook/update`,
                    payload,
                    config
                );

                setTaskGroups(remainingGroups);
                
                setDeleteModalState({ isOpen: false, groupId: null, message: "" });
                setWarningModal({
                    isOpen: true,
                    title: "Sucesso",
                    message: "Grupo removido com sucesso!",
                    onCloseAction: null
                });
            }
        } catch (error) {
            console.error("Erro ao remover grupo:", error);
            setDeleteModalState({ isOpen: false, groupId: null, message: "" });
            setWarningModal({
                isOpen: true,
                title: "Erro",
                message: "Ocorreu um erro ao tentar realizar a operação.",
                onCloseAction: null
            });
        }
    };

    const handleCloseWarning = () => {
        const action = warningModal.onCloseAction;
        setWarningModal({ ...warningModal, isOpen: false });
        if (action) action();
    };

    return (
        <div className="ds-page nbd-page">
            <Navbar activePage="activities" />

            <main className="ds-container ds-container--narrow nbd-container">
                <header className="ds-page-header nbd-header">
                    <div className="ds-page-header__text nbd-topbar">
                        <button
                            type="button"
                            className="ds-btn ds-btn--secondary ds-btn--icon nbd-back"
                            aria-label="Voltar"
                            onClick={() => navigate('/activitiesMain')}
                        >
                            <img src={iconArrowLeft} alt="" />
                        </button>
                        <div className="nbd-titles">
                            <h1 className="ds-page-header__title">Caderno: {notebookName}</h1>
                        </div>
                    </div>

                    <div className="ds-page-header__actions nbd-actions">
                        <button
                            type="button"
                            className="ds-btn ds-btn--primary"
                            onClick={() => navigate('/GroupSelect', { 
                                state: { 
                                    notebookId: notebookId, 
                                    currentGroupIds: taskGroups.map(g => g.id) 
                                } 
                            })}
                        >
                            Adicionar novo grupo
                        </button>
                    </div>
                </header>

                <section className="ds-card nbd-list-card">
                    {loading ? (
                        <p className="nbd-status">Carregando...</p>
                    ) : taskGroups.length === 0 ? (
                        <p className="nbd-status">Nenhum grupo encontrado neste caderno.</p>
                    ) : (
                        <div className="nbd-list">
                            {taskGroups.map((group) => (
                                <div className="nbd-row" key={group.id}>
                                    <button
                                        type="button"
                                        className="nbd-row-main"
                                        onClick={() => handleGroupClick(group)}
                                    >
                                        <span className="nbd-row-icon"><img src={iconDoubleCard} alt="" /></span>
                                        <span className="nbd-row-text">
                                            <span className="nbd-row-title">{group.name || "Grupo sem nome"}</span>
                                            <span className="ds-badge nbd-row-badge">
                                                {categoryMap[group.category] || group.category}
                                            </span>
                                        </span>
                                        <span className="nbd-row-chevron" aria-hidden="true">›</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="ds-btn ds-btn--ghost ds-btn--icon nbd-row-delete"
                                        onClick={(e) => requestRemoveGroup(e, group.id)}
                                        title="Remover Grupo do Caderno"
                                        aria-label="Remover Grupo do Caderno"
                                    >
                                        <TrashIcon />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </main>

            {/* --- MODAL DE DETALHES DO GRUPO --- */}
            {isDetailsModalOpen && selectedGroup && (
                <div className="ds-modal-overlay" onClick={closeDetailsModal}>
                    <div
                        className="ds-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="nbd-details-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="ds-modal__header">
                            <h2 id="nbd-details-title" className="ds-modal__title">{selectedGroup.name}</h2>
                            <button type="button" className="ds-modal__close" aria-label="Fechar" onClick={closeDetailsModal}>&times;</button>
                        </div>

                        <div className="ds-modal__body">
                            <p className="nbd-modal-category">
                                Categoria: {categoryMap[selectedGroup.category] || selectedGroup.category}
                            </p>

                            {getResolvedTasksForGroup(selectedGroup).length > 0 ? (
                                <div className="nbd-list">
                                    {getResolvedTasksForGroup(selectedGroup).map((task) => (
                                        <div key={task.id} className="nbd-row">
                                            <div className="nbd-task-tile" onClick={handleEditActivityInModal}>
                                                <span className="nbd-row-icon"><img src={iconActivitie} alt="" /></span>
                                                <span className="nbd-row-text">
                                                    <span className="nbd-row-title">
                                                        {task.prompt ? (task.prompt.slice(0, 40) + "...") : "Tarefa sem título"}
                                                    </span>
                                                    <span className="ds-badge nbd-row-badge">
                                                        {categoryMap[task.category] || task.category}
                                                    </span>
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="nbd-status">Este grupo não possui atividades.</p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL DE CONFIRMAÇÃO (DELETE) --- */}
            <DeleteModal 
                isOpen={deleteModalState.isOpen}
                onClose={() => setDeleteModalState({ ...deleteModalState, isOpen: false })}
                onConfirm={confirmRemoveGroup}
                message={deleteModalState.message}
            />

            {/* --- MODAL DE AVISO (SUCESSO/ERRO) --- */}
            <WarningModal 
                isOpen={warningModal.isOpen}
                onClose={handleCloseWarning}
                title={warningModal.title}
                message={warningModal.message}
            />
        </div>
    );
}

export default NotebookDetailsPage;