import React, { useState, useEffect } from "react";
import axios from "axios";
import "./style.css";
import iconArrowLeft from "../../assets/images/seta_icon_esquerda.png";
import iconActivitie from "../../assets/images/iconActivitie.png";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../../components/ui/NavBar/index.js";

const categoryMap = {
  reading: "Leitura",
  writing: "Escrita",
  vocabulary: "Vocabulário",
  comprehension: "Compreensão",
};

function mediaUrl(value) {
  if (!value) return null;
  if (typeof value === "string" && value.startsWith("http")) return value;
  const base = process.env.REACT_APP_API_BASE_URL || "";
  return base
    ? `${base.replace(/\/$/, "")}${value.startsWith("/") ? value : `/${value}`}`
    : value;
}

function AudioPlayer({ src }) {
  if (!src) return null;
  return (
    <div className="actd-audio-wrap">
      <audio src={src} controls className="actd-audio" />
    </div>
  );
}

function ActivityDetailsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const activityId = location.state?.activityId;

  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!activityId) {
      navigate("/activitiesMain", { replace: true });
      return;
    }

    const fetchActivity = async () => {
      try {
        const token = localStorage.getItem("authToken");
        if (!token) {
          navigate("/");
          return;
        }

        const config = {
          headers: { Authorization: `Bearer ${token}` },
        };

        const response = await axios.get(
          `${process.env.REACT_APP_API_BASE_URL}/task/`,
          config
        );

        const list = Array.isArray(response.data) ? response.data : [];
        const found = list.find((t) => t.id === activityId);
        if (found) {
          setActivity(found);
        } else {
          setError("Atividade não encontrada.");
        }
      } catch (err) {
        console.error("Erro ao buscar atividade:", err);
        setError("Erro ao carregar os detalhes da atividade.");
      } finally {
        setLoading(false);
      }
    };

    fetchActivity();
  }, [activityId, navigate]);

  if (!activityId) {
    return null;
  }

  return (
    <div className="ds-page actd-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow actd-container">
        <header className="ds-page-header actd-header">
          <div className="ds-page-header__text actd-topbar">
            <button
              type="button"
              onClick={() => navigate("/activitiesMain")}
              className="ds-btn ds-btn--secondary ds-btn--icon actd-back"
              aria-label="Voltar"
            >
              <img src={iconArrowLeft} alt="" />
            </button>
            <div className="actd-titles">
              <h1 className="ds-page-header__title">Detalhes da Atividade</h1>
            </div>
          </div>
        </header>

        {loading ? (
          <section className="ds-card">
            <div className="ds-empty">
              <p className="ds-empty__title">Carregando...</p>
            </div>
          </section>
        ) : error ? (
          <section className="ds-card">
            <div className="ds-empty">
              <p className="ds-empty__title">{error}</p>
              <div className="ds-empty__actions">
                <button
                  type="button"
                  className="ds-btn ds-btn--primary"
                  onClick={() => navigate("/activitiesMain")}
                >
                  Voltar para Atividades
                </button>
              </div>
            </div>
          </section>
        ) : activity ? (
          <div className="actd-stack">
            <section className="ds-card actd-summary">
              <span className="actd-summary-icon">
                <img src={iconActivitie} alt="Atividade" />
              </span>
              <div className="actd-summary-info">
                <h2 className="actd-prompt">{activity.prompt}</h2>
                <span className="ds-badge actd-category">
                  {categoryMap[activity.category] || activity.category}
                </span>
              </div>
            </section>

            <section className="ds-card">
              <h3 className="actd-section-title">Enunciado</h3>
              <p className="actd-enunciado">{activity.prompt || "—"}</p>
            </section>

            {(activity.alternatives?.length > 0 ||
              activity.options?.length > 0) && (
              <section className="ds-card">
                <h3 className="actd-section-title">Alternativas</h3>
                <ul className="actd-alternativas">
                  {(activity.alternatives || activity.options || []).map(
                    (opt, idx) => {
                      const text =
                        typeof opt === "string"
                          ? opt
                          : opt?.text ?? opt?.texto ?? "";
                      const isCorrect =
                        typeof opt === "object" &&
                        (opt?.isCorrect === true || opt?.correta === true);
                      return (
                        <li
                          key={idx}
                          className={`actd-alt-item ${
                            isCorrect ? "actd-alt-correct" : ""
                          }`}
                        >
                          <span className="actd-alt-text">{text || "—"}</span>
                          {isCorrect && (
                            <span className="ds-badge actd-alt-badge">
                              Correta
                            </span>
                          )}
                        </li>
                      );
                    }
                  )}
                </ul>
              </section>
            )}

            {(activity.imageFile || activity.imageUrl) && (
              <section className="ds-card">
                <h3 className="actd-section-title">Imagem</h3>
                <div className="actd-media-wrap">
                  <img
                    src={mediaUrl(activity.imageFile || activity.imageUrl)}
                    alt="Atividade"
                    className="actd-image"
                  />
                </div>
              </section>
            )}

            {(activity.audioFile || activity.audioUrl) && (
              <section className="ds-card">
                <h3 className="actd-section-title">Áudio</h3>
                <AudioPlayer
                  src={mediaUrl(activity.audioFile || activity.audioUrl)}
                />
              </section>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}

export default ActivityDetailsPage;
