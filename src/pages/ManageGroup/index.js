import React, { useState, useEffect } from "react";
import "./style.css";
import axios from "axios";
import iconArrowLeft from "../../assets/images/seta_icon_esquerda.png";
import iconDoubleCard from "../../assets/images/iconDoublecard.png";
import iconActivitie from "../../assets/images/iconActivitie.png";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";
import SearchBar from "../../components/ui/SearchBar/Search"; // Importação do SearchBar
import PageTurner from "../../components/ui/PageTurner";

// --- Componente DeleteModal ---
const DeleteModal = ({ isOpen, onClose, onConfirm, title, message }) => {
  if (!isOpen) return null;

  return (
    <div className="ds-modal-overlay mgrp-confirm-overlay">
      <div className="ds-modal ds-modal--sm" role="dialog" aria-modal="true" aria-labelledby="mgrp-confirm-title">
        <div className="ds-modal__header">
          <h2 id="mgrp-confirm-title" className="ds-modal__title">{title || "Excluir"}</h2>
          <button type="button" className="ds-modal__close" aria-label="Fechar" onClick={onClose}>&times;</button>
        </div>
        <div className="ds-modal__body">
          <p className="mgrp-modal-text">{message || "Tem certeza que deseja realizar esta ação?"}</p>
        </div>
        <div className="ds-modal__footer">
          <button type="button" className="ds-btn ds-btn--secondary" onClick={onClose}>Cancelar</button>
          <button type="button" className="ds-btn ds-btn--danger" onClick={onConfirm}>Excluir</button>
        </div>
      </div>
    </div>
  );
};

// --- Ícone da Lixeira ---
const TrashIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M5 6H19L18.1245 19.133C18.0544 20.1836 17.1818 21 16.1289 21H7.87111C6.81818 21 5.94558 20.1836 5.87554 19.133L5 6Z" stroke="currentColor" strokeWidth="2"/>
        <path d="M9 6V3H15V6" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
        <path d="M3 6H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M10 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M14 10V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    </svg>
);

function ManageGroupPage() {
    const navigate = useNavigate();
    const [groups, setGroups] = useState([]);
    const [allTasks, setAllTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    
    // Estado da Pesquisa
    const [searchTerm, setSearchTerm] = useState(""); 

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 4;

    // Estado do Modal de Detalhes do Grupo
    const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
    const [selectedGroup, setSelectedGroup] = useState(null);

    // Estados para o Modal de Confirmação (Delete)
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState({ type: null, id: null, message: '' }); 
    
    const categoryMap = {
        reading: "Leitura",
        writing: "Escrita",
        vocabulary: "Vocabulário",
        comprehension: "Compreensão"
    };

    useEffect(() => {
        const fetchData = async () => {
            try {
                const token = localStorage.getItem("authToken");
                if (!token) {
                    navigate("/");
                    return;
                }
                const config = { headers: { Authorization: `Bearer ${token}` } };
                const [groupsResponse, tasksResponse] = await Promise.all([
                    axios.get(`${process.env.REACT_APP_API_BASE_URL}/task-group/list-by-educator`, config),
                    axios.get(`${process.env.REACT_APP_API_BASE_URL}/task/`, config)
                ]);

                if (Array.isArray(groupsResponse.data)) setGroups(groupsResponse.data);
                if (Array.isArray(tasksResponse.data)) setAllTasks(tasksResponse.data);
                setLoading(false);
            } catch (error) {
                console.error("Erro ao buscar dados:", error);
                setLoading(false);
            }
        };
        fetchData();
    }, [navigate]);

    // Resetar a paginação quando o termo de busca mudar
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm]);

    // --- Controles do Modal de Detalhes ---
    const handleGroupClick = (group) => {
        setSelectedGroup(group);
        setIsGroupModalOpen(true);
    };

    const closeGroupModal = () => {
        setIsGroupModalOpen(false);
        setSelectedGroup(null);
    };

    // --- Passo 1: Solicitar Exclusão de GRUPO ---
    const requestDeleteGroup = (e, id) => {
        e.stopPropagation();
        setDeleteTarget({ 
            type: 'GROUP', 
            id: id,
            message: "Tem certeza que deseja excluir este grupo? Esta ação não pode ser desfeita."
        });
        setIsDeleteModalOpen(true);
    };

    // --- Passo 1: Solicitar Remoção de ATIVIDADE do Grupo ---
    const requestRemoveActivityFromGroup = (e, taskId) => {
        e.stopPropagation();
        
        const currentTasksCount = selectedGroup.tasksIds ? selectedGroup.tasksIds.length : 0;
        let warningMessage = "Tem certeza que deseja remover esta atividade do grupo?";

        if (currentTasksCount <= 1) {
            warningMessage = "Esta é a única atividade do grupo. Ao removê-la, o grupo também será excluído. Deseja continuar?";
        }

        setDeleteTarget({ 
            type: 'TASK_FROM_GROUP', 
            id: taskId,
            message: warningMessage
        });
        setIsDeleteModalOpen(true);
    };

    // --- Passo 2: Confirmar a Ação (Executada pelo Modal) ---
    const handleConfirmAction = async () => {
        if (!deleteTarget.type) return;

        const token = localStorage.getItem("authToken");
        const config = { headers: { Authorization: `Bearer ${token}` } };

        try {
            // CASO 1: Deletar Grupo Inteiro
            if (deleteTarget.type === 'GROUP') {
                await axios.delete(`${process.env.REACT_APP_API_BASE_URL}/task-group/delete/${deleteTarget.id}`, config);
                setGroups(groups.filter(group => group.id !== deleteTarget.id));
            } 
            // CASO 2: Remover Atividade de dentro do Grupo
            else if (deleteTarget.type === 'TASK_FROM_GROUP') {
                const currentTaskIds = selectedGroup.tasksIds || [];
                const newTaskIds = currentTaskIds.filter(id => id !== deleteTarget.id);

                // Se não sobrou nenhuma atividade -> Deleta o grupo
                if (newTaskIds.length === 0) {
                    await axios.delete(`${process.env.REACT_APP_API_BASE_URL}/task-group/delete/${selectedGroup.id}`, config);
                    setGroups(groups.filter(g => g.id !== selectedGroup.id));
                    setIsGroupModalOpen(false);
                    setSelectedGroup(null);
                } 
                // Se ainda tem atividades -> Atualiza o grupo
                else {
                    const payload = {
                        id: selectedGroup.id,
                        tasksIds: newTaskIds
                    };
                    await axios.put(`${process.env.REACT_APP_API_BASE_URL}/task-group/update`, payload, config);

                    const updatedGroup = { ...selectedGroup, tasksIds: newTaskIds };
                    setSelectedGroup(updatedGroup);
                    setGroups(groups.map(g => g.id === selectedGroup.id ? updatedGroup : g));
                }
            }
        } catch (error) {
            console.error("Erro na operação:", error);
            alert("Ocorreu um erro ao processar a solicitação.");
        } finally {
            setIsDeleteModalOpen(false);
            setDeleteTarget({ type: null, id: null, message: '' });
        }
    };

    const handleEditActivityInModal = () => {
        // Lógica de edição futura
    };

    const getResolvedTasksForGroup = (group) => {
        if (!group || !group.tasksIds) return [];
        return group.tasksIds
            .map(id => allTasks.find(task => task.id === id))
            .filter(Boolean);
    };

    // --- LÓGICA DE FILTRAGEM E PAGINAÇÃO ---
    const filteredGroups = groups.filter(group => 
        group.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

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
                        <a href="/activitiesMain" className="ds-btn ds-btn--secondary ds-btn--icon mgrp-back" aria-label="Voltar">
                            <img src={iconArrowLeft} alt="" />
                        </a>
                        <div className="mgrp-titles">
                            <h1 className="ds-page-header__title">Grupo de atividades</h1>
                            <p className="ds-page-header__subtitle">Gerencie os grupos de atividades</p>
                        </div>
                    </div>

                    <div className="ds-page-header__actions mgrp-actions">
                        <SearchBar
                            searchTerm={searchTerm}
                            setSearchTerm={setSearchTerm}
                            placeholder="Pesquisar..."
                            onFilterClick={() => console.log("Filtro clicado")}
                        />

                        <button
                            type="button"
                            className="ds-btn ds-btn--primary"
                            onClick={() => navigate('/GroupActivities')}
                        >
                            Novo Grupo
                        </button>
                    </div>
                </header>

                <section className="ds-card mgrp-list-card">
                    {loading ? (
                        <p className="mgrp-status">Carregando grupos...</p>
                    ) : filteredGroups.length === 0 ? (
                        <p className="mgrp-status">Nenhum grupo encontrado.</p>
                    ) : (
                        <div className="mgrp-list">
                            {currentGroups.map((group) => (
                                <div className="mgrp-row" key={group.id}>
                                    <button
                                        type="button"
                                        className="mgrp-row-main"
                                        onClick={() => handleGroupClick(group)}
                                    >
                                        <span className="mgrp-row-icon"><img src={iconDoubleCard} alt="" /></span>
                                        <span className="mgrp-row-text">
                                            <span className="mgrp-row-title">{group.name}</span>
                                            <span className="ds-badge mgrp-row-badge">
                                                {categoryMap[group.category] || group.category}
                                            </span>
                                        </span>
                                        <span className="mgrp-row-chevron" aria-hidden="true">›</span>
                                    </button>

                                    <button
                                        type="button"
                                        className="ds-btn ds-btn--ghost ds-btn--icon mgrp-row-delete"
                                        onClick={(e) => requestDeleteGroup(e, group.id)}
                                        title="Remover Grupo"
                                        aria-label="Remover Grupo"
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

            {/* --- MODAL DE DETALHES DO GRUPO --- */}
            {isGroupModalOpen && selectedGroup && (
                <div className="ds-modal-overlay" onClick={closeGroupModal}>
                    <div
                        className="ds-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="mgrp-group-modal-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="ds-modal__header">
                            <h2 id="mgrp-group-modal-title" className="ds-modal__title">{selectedGroup.name}</h2>
                            <button type="button" className="ds-modal__close" aria-label="Fechar" onClick={closeGroupModal}>&times;</button>
                        </div>

                        <div className="ds-modal__body">
                            <p className="mgrp-modal-category">
                                Categoria: {categoryMap[selectedGroup.category] || selectedGroup.category}
                            </p>

                            {getResolvedTasksForGroup(selectedGroup).length > 0 ? (
                                <div className="mgrp-list">
                                    {getResolvedTasksForGroup(selectedGroup).map((task) => (
                                        <div key={task.id} className="mgrp-row">
                                            <div className="mgrp-task-tile" onClick={handleEditActivityInModal}>
                                                <span className="mgrp-row-icon"><img src={iconActivitie} alt="" /></span>
                                                <span className="mgrp-row-text">
                                                    <span className="mgrp-row-title">{task.prompt?.slice(0, 40) + "..."}</span>
                                                    <span className="ds-badge mgrp-row-badge">
                                                        {categoryMap[task.category] || task.category}
                                                    </span>
                                                </span>
                                            </div>

                                            <button
                                                type="button"
                                                className="ds-btn ds-btn--ghost ds-btn--icon mgrp-row-delete"
                                                onClick={(e) => requestRemoveActivityFromGroup(e, task.id)}
                                                aria-label="Remover atividade do grupo"
                                            >
                                                <TrashIcon />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="mgrp-status">Este grupo não possui atividades.</p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL DE CONFIRMAÇÃO (renderizado por último para ficar acima do modal do grupo) --- */}
            <DeleteModal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                onConfirm={handleConfirmAction}
                title={deleteTarget.type === 'GROUP' ? "Excluir Grupo" : "Remover Atividade"}
                message={deleteTarget.message}
            />
        </div>
    );
}

export default ManageGroupPage;