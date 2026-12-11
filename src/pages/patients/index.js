import React, { useState, useEffect, useCallback, useRef } from 'react';
import './style.css';
import axios from 'axios';
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from '../../components/ui/PageTurner/index.js';
import iconRandom from '../../assets/images/icon_random.png';
import addIcon from '../../assets/images/icon-button-aluno.png';
import { useNavigate } from 'react-router-dom';

import CreateStudentModal from '../../components/ui/CreateStudentModal/index.js';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

function mapGender(gender) {
  if (!gender) return null;
  const g = String(gender).toLowerCase();
  if (g === 'male' || g === 'masculino' || g === 'm') return 'Masculino';
  if (g === 'female' || g === 'feminino' || g === 'f') return 'Feminino';
  return gender;
}

function StudentCard({ aluno, onVerPerfil, progressMap }) {
  const cardRef = useRef(null);
  const progress = progressMap[aluno.id];
  const genderLabel = mapGender(aluno.gender);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onVerPerfil(aluno.id, 'observe');
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [aluno.id, onVerPerfil]);

  const pct = progress?.accuracy != null ? Math.round(progress.accuracy * 100) : null;
  const loading = progress?.loading;

  return (
    <div className="alunos-card" ref={cardRef}>
      <div className="alunos-card-top">
        <img
          src={aluno.photoUrl || iconRandom}
          alt={aluno.name || "Avatar"}
          className="alunos-card-avatar"
          onError={(e) => { e.currentTarget.src = iconRandom; }}
        />
        <div className="alunos-card-info">
          <h3 className="alunos-card-name">{aluno.name}</h3>
          <p className="alunos-card-meta">
            {aluno.age} anos{genderLabel ? ` • ${genderLabel}` : ''}
          </p>
          <p className="alunos-card-level">
            {aluno.learningTopics && aluno.learningTopics.length > 0
              ? aluno.learningTopics[0]
              : 'Sem nível definido'}
          </p>
        </div>
        <button
          className="alunos-ver-perfil"
          onClick={() => onVerPerfil(aluno.id, 'click')}
        >
          Ver Perfil
        </button>
      </div>

      <div className="alunos-progress">
        <div className="alunos-progress-row">
          <span className="alunos-progress-label">Progresso Geral</span>
          <span className="alunos-progress-pct">
            {loading ? '...' : pct != null ? `${pct}%` : '—'}
          </span>
        </div>
        <div className="alunos-progress-bar">
          <div
            className="alunos-progress-fill"
            style={{ width: loading || pct == null ? '0%' : `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function AlunosPage() {
  const navigate = useNavigate();
  const [alunos, setAlunos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [progressMap, setProgressMap] = useState({});
  const itemsPerPage = 4;

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const fetchAlunos = useCallback(async () => {
    try {
      setLoading(true);
      const educatorId = localStorage.getItem('userId');
      const token = localStorage.getItem('authToken');
      if (!educatorId || !token) {
        alert('Sessão inválida. Por favor, faça login novamente.');
        navigate('/');
        return;
      }

      const config = { headers: { Authorization: `Bearer ${token}` } };
      const response = await axios.get(`${API_BASE_URL}/student/`, config);

      let listaCompleta = [];
      if (Array.isArray(response.data)) {
        listaCompleta = response.data;
      } else if (response.data && Array.isArray(response.data.students)) {
        listaCompleta = response.data.students;
      }

      const meusAlunos = listaCompleta
        .filter(aluno => String(aluno.educatorId) === String(educatorId))
        .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt-BR'));

      setAlunos(meusAlunos);
    } catch (error) {
      console.error("Erro ao buscar alunos:", error);
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchAlunos();
  }, [fetchAlunos]);

  const handleAction = useCallback((studentId, type) => {
    if (type === 'click') {
      navigate('/alunosDetails', { state: { studentId } });
      return;
    }
    setProgressMap(prev => {
      if (prev[studentId] !== undefined) return prev;
      const token = localStorage.getItem('authToken');
      axios
        .get(`${API_BASE_URL}/task-notebook-session/analysis/student/${studentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .then(res => {
          const accuracy = res.data?.total?.accuracy ?? null;
          setProgressMap(p => ({ ...p, [studentId]: { accuracy } }));
        })
        .catch(() => {
          setProgressMap(p => ({ ...p, [studentId]: { accuracy: null } }));
        });
      return { ...prev, [studentId]: { loading: true } };
    });
  }, [navigate]);

  const filteredAlunos = alunos.filter(a =>
    (a.name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const indexOfLast = currentPage * itemsPerPage;
  const indexOfFirst = indexOfLast - itemsPerPage;
  const currentAlunos = filteredAlunos.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.ceil(filteredAlunos.length / itemsPerPage);

  return (
    <div className="ds-page alunos-page">
      <Navbar activePage="students" />

      <main className="ds-container ds-container--narrow alunos-main">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Alunos</h1>
            <p className="ds-page-header__subtitle">Visualize e gerencie informações e progresso de cada aluno.</p>
          </div>
          <div className="ds-page-header__actions">
            <button
              type="button"
              className="ds-btn ds-btn--primary create-patient-bnt"
              onClick={() => setIsCreateModalOpen(true)}
            >
              <img src={addIcon} alt="" className="alunos-add-icon" />
              Cadastrar Aluno
            </button>
          </div>
        </header>

        <div className="alunos-search">
          <svg className="alunos-search-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="text"
            className="alunos-search-input"
            placeholder="Buscar aluno por nome..."
            aria-label="Buscar aluno por nome..."
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
          />
        </div>

        {!loading && (
          <p className="alunos-count-label">
            Alunos organizados em ordem alfabética ({filteredAlunos.length} aluno{filteredAlunos.length !== 1 ? 's' : ''})
          </p>
        )}

        {loading ? (
          <p className="alunos-state">Carregando alunos...</p>
        ) : filteredAlunos.length === 0 ? (
          <p className="alunos-state">Nenhum aluno encontrado.</p>
        ) : (
          <div className="alunos-grid">
            {currentAlunos.map(aluno => (
              <StudentCard
                key={aluno.id}
                aluno={aluno}
                onVerPerfil={handleAction}
                progressMap={progressMap}
              />
            ))}
          </div>
        )}

        <div className="alunos-pager">
          <PageTurner
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={page => setCurrentPage(page)}
          />
        </div>
      </main>

      <CreateStudentModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSaveSuccess={fetchAlunos} 
		
      />
    </div>
  );
}

export default AlunosPage;