import React, { useEffect, useState } from "react";
import "./styles.css";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";

import Navbar from "../../components/ui/NavBar/index.js";
import { BackChevronIcon } from "../../components/ui/BackIcons";
const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

// --- NOVA FUNÇÃO AUXILIAR PARA FORMATAR O TEMPO ---
const formatDuration = (seconds) => {
  const val = Number(seconds) || 0; // Garante que é número

  // Se for menos de 1 minuto, mostra em segundos
  if (val < 60) {
    return `${Math.round(val)} segundos`;
  }

  // Se for maior, calcula minutos e segundos restantes
  const m = Math.floor(val / 60);
  const s = Math.round(val % 60);

  if (s === 0) return `${m} minutos`;
  return `${m} min e ${s} seg`;
};

function ReportSession() {
  const navigate = useNavigate();
  const location = useLocation();

  // Recebe sessionId da tela anterior
  const { sessionId } = location.state || {};

  const [loading, setLoading] = useState(true);

  const [sessionData, setSessionData] = useState({
    title: "Carregando...",
    timeMetrics: [],
    categoryRates: [],
    activityRates: [],
    observation: null,
  });

  useEffect(() => {
    if (!sessionId) {
      alert("Erro: sessão não identificada.");
      navigate(-1);
      return;
    }

    const fetchSessionData = async () => {
      try {
        const token = localStorage.getItem("authToken");

        const res = await axios.get(
          `${API_BASE_URL}/task-notebook-session/report/${sessionId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        const api = res.data;

        const formatPercent = (value) => {
          const n = Number(value);
          if (!Number.isFinite(n)) return "0%";
          return `${n.toFixed(1)}%`;
        };

        const displayTitle = api.sessionName
          ? api.sessionName
          : `Sessão ${sessionId.substring(0, 8)}`;

        setSessionData({
          title: displayTitle,

          timeMetrics: [
            {
              label: "Tempo total da sessão",
              value: formatDuration(api.totalTimeSession),
            },
            {
              label: "Tempo médio de resposta",
              value: formatDuration(api.averageTimePerQuestion),
            },
            {
              label: "Tempo médio para acerto",
              value: formatDuration(api.averageCorrectTime),
            },
            {
              label: "Tempo médio para erro",
              value: formatDuration(api.averageIncorrectTime),
            },
          ],

          categoryRates: api.percentageByCategory
            ? Object.entries(api.percentageByCategory).map(([key, val]) => ({
                label: key,
                value: formatPercent(val),
              }))
            : [],

          activityRates: api.percentageByType
            ? Object.entries(api.percentageByType).map(([key, val]) => ({
                label: key,
                value: formatPercent(val),
              }))
            : [],

          observation: api.observation || null,
        });

        setLoading(false);
      } catch (err) {
        console.error("Erro ao carregar relatório:", err);
        setLoading(false);
      }
    };

    fetchSessionData();
  }, [sessionId, navigate]);

  return (
    <div className="ds-page rs-page">
      <Navbar activePage="reports" />

      <main className="ds-container">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button
              type="button"
              className="ds-back-link"
              onClick={() => navigate(-1)}
            >
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">{sessionData.title}</h1>
          </div>
        </header>

        {loading ? (
          <div className="ds-card rs-loading">
            <p className="rs-muted">Gerando relatório...</p>
          </div>
        ) : (
          <div className="ds-stack ds-stack--lg">
            <section className="ds-section">
              <h2 className="ds-section-title">Relação de tempos e taxas</h2>

              <div className="rs-times">
                {sessionData.timeMetrics.map((item, i) => (
                  <div key={i} className="rs-time">
                    <span className="rs-time__label">{item.label}</span>
                    <span className="rs-time__value">{item.value}</span>
                  </div>
                ))}
              </div>
            </section>

            <div className="ds-grid ds-grid--2">
            <section className="ds-card rs-rates">
              <h2 className="ds-card__title">Taxa de acerto por categoria</h2>
              <div className="rs-rates__list">
                {sessionData.categoryRates.length > 0 ? (
                  sessionData.categoryRates.map((item, i) => (
                    <div key={i} className="rs-rate">
                      <span className="rs-rate__label">
                        {(() => {
                          if (item.label === "reading")
                            return "Leitura";
                          if (item.label === "writing")
                            return "Escrita";
                          if (item.label === "vocabulary")
                            return "Vocabulário";
                          if (item.label === "comprehension")
                            return "Compreensão";
                          return item.label;
                        })()}
                      </span>
                      <span className="rs-rate__value">{item.value}</span>
                    </div>
                  ))
                ) : (
                  <p className="rs-muted">Sem dados de categoria</p>
                )}
              </div>
            </section>
            <section className="ds-card rs-rates">
              <h2 className="ds-card__title">Taxa de acerto por tipo de atividade</h2>
              <div className="rs-rates__list">
                {sessionData.activityRates.length > 0 ? (
                  sessionData.activityRates.map((item, i) => (
                    <div key={i} className="rs-rate">
                      <span className="rs-rate__label">
                        {(() => {
                          if (item.label === "multipleChoice")
                            return "Múltipla escolha";
                          if (item.label === "multipleChoiceWithMedia")
                            return "Múltipla escolha com mídia";
                          return item.label;
                        })()}
                      </span>
                      <span className="rs-rate__value">{item.value}</span>
                    </div>
                  ))
                ) : (
                  <p className="rs-muted">Sem dados de tipo</p>
                )}
              </div>
            </section>
            </div>

            {sessionData.observation && (
              <section className="ds-card rs-observation">
                <h2 className="ds-card__title">Observações da Sessão</h2>
                <p className="rs-observation__text">{sessionData.observation}</p>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default ReportSession;
