import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom"; 
import "./style.css";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import labirintoLogo from "../../assets/images/logo.png";

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

const formatTime = (totalSeconds) => {
  if (!totalSeconds || isNaN(totalSeconds)) return "00:00";
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const formattedMinutes = String(minutes).padStart(2, "0");
  const formattedSeconds = String(seconds).padStart(2, "0");
  return `${formattedMinutes}:${formattedSeconds}`;
};

const PlayIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5v14l11-7z" />
  </svg>
);

const PauseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
  </svg>
);

const ChevronLeftIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const CheckIcon = ({ size = 20 }) => (
  <svg className="sinit-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const CrossIcon = ({ size = 20 }) => (
  <svg className="sinit-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const ClockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <polyline points="12 7 12 12 15 14" />
  </svg>
);

const AudioPlayerControl = ({ audioSrc }) => {
  const audioRef = React.useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.play().catch((error) => console.error(error));
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [audioSrc]);

  if (!audioSrc) return null;

  const handleTogglePlay = () => setIsPlaying((prev) => !prev);
  const handleTimeUpdate = () => setCurrentTime(audioRef.current?.currentTime || 0);
  const handleLoadedMetadata = () => setDuration(audioRef.current?.duration || 0);
  const handleAudioEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioRef.current) audioRef.current.currentTime = 0;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="sinit-audio">
      <audio
        ref={audioRef}
        src={audioSrc}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleAudioEnded}
        preload="metadata"
      />
      <button
        type="button"
        className="sinit-audio__btn"
        onClick={handleTogglePlay}
        aria-label={isPlaying ? "Pausar" : "Reproduzir"}
      >
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </button>
      <div className="sinit-audio__track">
        <div className="sinit-audio__fill" style={{ width: `${progressPercent}%` }} />
      </div>
      <div className="sinit-audio__time">
        {formatTime(duration - currentTime)}
      </div>
    </div>
  );
};

const OptionButtons = ({ options, onSelect, selectedId, isAnswered, feedback }) => {
  return (
    <div className="sinit-options">
      {options.map((opt, index) => {
        const safeId = opt.id || opt._id || String(index);
        const isSelected = String(selectedId) === String(safeId);

        let classes = "sinit-option session-option-btn";
        if (isAnswered) {
          if (isSelected) {
            classes += feedback === true ? " sinit-option--correct" : " sinit-option--incorrect";
          } else {
            classes += " sinit-option--disabled";
          }
        } else if (isSelected) {
          classes += " sinit-option--selected";
        }

        return (
          <button
            key={safeId}
            type="button"
            className={classes}
            onClick={() => !isAnswered && onSelect(safeId)}
            disabled={isAnswered}
            aria-pressed={isSelected}
          >
            <span className="sinit-option__label">{opt.text || opt.label || "Opção"}</span>
            {isAnswered && isSelected && (feedback === true ? <CheckIcon /> : <CrossIcon />)}
          </button>
        );
      })}
    </div>
  );
};

const ActivityImage = ({ src }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="sinit-activity-image"
        aria-label="Ampliar imagem"
        onClick={() => setOpen(true)}
      >
        <img src={src} alt="Atividade" className="sinit-activity-image__img" />
        <span className="sinit-zoom-badge" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            <line x1="11" y1="8" x2="11" y2="14"></line>
            <line x1="8" y1="11" x2="14" y2="11"></line>
          </svg>
        </span>
      </button>

      {open && createPortal(
        <div
          className="sinit-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Imagem ampliada"
          onClick={() => setOpen(false)}
        >
          <div className="sinit-lightbox__box" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ds-btn ds-btn--secondary ds-btn--icon sinit-lightbox__close"
              aria-label="Fechar"
              onClick={() => setOpen(false)}
            >
              <ChevronLeftIcon />
            </button>

            <img
              src={src}
              alt="Atividade ampliada"
              className="sinit-lightbox__img"
            />
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

const MixedActivity = (props) => {
  const { imageSrc, question, audioSrc, ...rest } = props;
  return (
    <>
      {imageSrc && <ActivityImage src={imageSrc} />}
      {audioSrc && <AudioPlayerControl audioSrc={audioSrc} />}
      <h2 className="sinit-question">{question}</h2>
      <OptionButtons {...rest} />
    </>
  );
};

const VisualActivity = (props) => {
  const { imageSrc, question, ...rest } = props;
  return (
    <>
      {imageSrc && <ActivityImage src={imageSrc} />}
      <h2 className="sinit-question">{question}</h2>
      <OptionButtons {...rest} />
    </>
  );
};

const AudioActivity = (props) => {
  const { question, audioSrc, ...rest } = props;
  return (
    <>
      <h2 className="sinit-question">{question}</h2>
      {audioSrc && <AudioPlayerControl audioSrc={audioSrc} />}
      <OptionButtons {...rest} />
    </>
  );
};

const ConstructionActivity = (props) => {
  const { question, ...rest } = props;
  return (
    <>
      <h2 className="sinit-question">{question}</h2>
      <OptionButtons {...rest} />
    </>
  );
};

function SessionInitPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const { task, tasks, sessionId } = location.state || {};

  const [sessionActivities] = useState(tasks ? tasks : task ? [task] : []);
  const [currentActivityIndex, setCurrentActivityIndex] = useState(0);
  const [sessionTimeElapsed, setSessionTimeElapsed] = useState(0);
  const [questionStartTime, setQuestionStartTime] = useState(Date.now());

  const [selectedAlternativeId, setSelectedAlternativeId] = useState(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [answerFeedback, setAnswerFeedback] = useState(null);
  const [taskDetails, setTaskDetails] = useState(null);

  const [isBnW, setIsBnW] = useState(() => localStorage.getItem("sessionBnW") === "1");

  const [showObservationModal, setShowObservationModal] = useState(false);
  const [observationText, setObservationText] = useState("");
  const [correctAnswers, setCorrectAnswers] = useState(0);

  useEffect(() => {
    localStorage.setItem("sessionBnW", isBnW ? "1" : "0");
  }, [isBnW]);

  useEffect(() => {
    if (showObservationModal) return;
    const timerId = setInterval(() => setSessionTimeElapsed((prev) => prev + 1), 1000);
    return () => clearInterval(timerId);
  }, [showObservationModal]);

  useEffect(() => {
    setSelectedAlternativeId(null);
    setIsAnswered(false);
    setAnswerFeedback(null);
    setQuestionStartTime(Date.now());
    setTaskDetails(null);

    const taskId = sessionActivities[currentActivityIndex]?.id || sessionActivities[currentActivityIndex]?._id;
    if (!taskId) return;

    const token = localStorage.getItem("authToken");
    fetch(`${API_BASE_URL}/task/${taskId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        setTaskDetails(data);
      })
      .catch((err) => console.error(err));
  }, [currentActivityIndex, sessionActivities]);

  useEffect(() => {
    if (!isAnswered || answerFeedback !== null || !taskDetails || !selectedAlternativeId) return;

    const selectedAlt = taskDetails.alternatives?.find(
      (alt) => String(alt.id ?? alt._id) === String(selectedAlternativeId)
    );
    if (selectedAlt !== undefined) {
      setAnswerFeedback(selectedAlt.isCorrect);
      if (selectedAlt.isCorrect) setCorrectAnswers((prev) => prev + 1);
    }
  }, [taskDetails, isAnswered, answerFeedback, selectedAlternativeId]);

  const currentActivity = sessionActivities[currentActivityIndex];
  const isLastActivity = currentActivityIndex === sessionActivities.length - 1;

  const handleOptionSelect = (alternativeId) => {
    if (isAnswered) return;
    setSelectedAlternativeId(alternativeId);
  };

  const handleConfirmAnswer = async () => {
    if (!selectedAlternativeId || isAnswered) return;

    const timeToAnswer = Math.max(0, Math.floor((Date.now() - questionStartTime) / 1000));
    const taskId = currentActivity?.id || currentActivity?._id;

    const selectedAlt = taskDetails?.alternatives?.find(
      (alt) => String(alt.id ?? alt._id) === String(selectedAlternativeId)
    );

    setIsAnswered(true);

    if (selectedAlt !== undefined) {
      setAnswerFeedback(selectedAlt.isCorrect);
      if (selectedAlt.isCorrect) setCorrectAnswers((prev) => prev + 1);
    }

    const payload = {
      sessionId: sessionId,
      taskId: taskId,
      selectedAlternativeId: selectedAlternativeId,
      timeToAnswer: timeToAnswer,
    };

    try {
      const token = localStorage.getItem("authToken");
      const response = await axios.post(`${API_BASE_URL}/task-notebook-session/answer`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (selectedAlt === undefined) {
        const lastAnswer = response.data.answers?.[response.data.answers.length - 1];
        const apiIsCorrect = lastAnswer ? lastAnswer.isCorrect : false;
        setAnswerFeedback(apiIsCorrect);
        if (apiIsCorrect) setCorrectAnswers((prev) => prev + 1);
      }
    } catch (error) {
      console.error(error);
      if (selectedAlt === undefined) setAnswerFeedback(false);
    }
  };

  const finishSession = async () => {
    if (!sessionId) {
      setShowObservationModal(true);
      return;
    }

    try {
      const token = localStorage.getItem("authToken");
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.post(`${API_BASE_URL}/task-notebook-session/finish`, { sessionId }, config);
      setShowObservationModal(true);
    } catch (error) {
      alert("Sessão encerrada.");
      navigate("/home");
    }
  };

  const handleSaveObservation = async () => {
    if (sessionId && observationText.trim()) {
      try {
        const token = localStorage.getItem("authToken");
        await axios.post(
          `${API_BASE_URL}/task-notebook-session/observation`,
          { sessionId, observation: observationText.trim() },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } catch (err) {
        console.error(err);
      }
    }
    navigate("/home");
  };

  const handleNextOrFinish = async () => {
    if (isLastActivity) await finishSession();
    else setCurrentActivityIndex((prev) => prev + 1);
  };

  const renderActivity = () => {
    if (!currentActivity) return <div className="sinit-loading">Carregando Atividade...</div>;

    const options = taskDetails?.alternatives || currentActivity.alternatives || currentActivity.options || [];

    const activityKey = currentActivity.id || currentActivityIndex;
    const activityProps = {
      question: currentActivity.prompt || currentActivity.question || "Selecione:",
      options,
      imageSrc: currentActivity.imageFile,
      audioSrc: currentActivity.audioFile,
      onSelect: handleOptionSelect,
      selectedId: selectedAlternativeId,
      isAnswered: isAnswered,
      feedback: answerFeedback,
    };

    let componentKey = "construction";
    if (activityProps.imageSrc && activityProps.audioSrc) componentKey = "mixed";
    else if (activityProps.imageSrc) componentKey = "visual";
    else if (activityProps.audioSrc) componentKey = "audio";

    switch (componentKey) {
      case "mixed": return <MixedActivity key={activityKey} {...activityProps} />;
      case "visual": return <VisualActivity key={activityKey} {...activityProps} />;
      case "audio": return <AudioActivity key={activityKey} {...activityProps} />;
      default: return <ConstructionActivity key={activityKey} {...activityProps} />;
    }
  };

  const totalMins = Math.floor(sessionTimeElapsed / 60);
  const totalSecs = sessionTimeElapsed % 60;
  const timeLabel = totalMins > 0 ? `${totalMins} min e ${totalSecs} seg` : `${totalSecs} segundos`;

  const totalActivities = sessionActivities.length;
  const accuracyPercent = totalActivities > 0 ? Math.round((correctAnswers / totalActivities) * 100) : 0;

  return (
    <div className={`ds-page sinit-page${isBnW ? " sinit-bw" : ""}`}>
      <header className="sinit-header">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="ds-btn ds-btn--secondary ds-btn--icon sinit-header__back"
          aria-label="Voltar"
        >
          <ChevronLeftIcon />
        </button>
        <img src={labirintoLogo} alt="Logo" className="sinit-header__logo" />
        <button
          type="button"
          className="ds-btn ds-btn--secondary sinit-header__toggle"
          onClick={() => setIsBnW((prev) => !prev)}
          aria-pressed={isBnW}
        >
          {isBnW ? "Modo normal" : "Preto e branco"}
        </button>
      </header>

      <main className="sinit-main">
        <div className="sinit-card">
          <div className="sinit-topbar">
            <div className="sinit-progress">
              {totalActivities > 0 && (
                <>
                  <span className="sinit-progress__label">
                    Atividade {currentActivityIndex + 1} de {totalActivities}
                  </span>
                  <div
                    className="sinit-progress__track"
                    role="progressbar"
                    aria-label="Progresso da sessão"
                    aria-valuemin={0}
                    aria-valuemax={totalActivities}
                    aria-valuenow={currentActivityIndex + 1}
                  >
                    <div
                      className="sinit-progress__fill"
                      style={{ width: `${((currentActivityIndex + 1) / totalActivities) * 100}%` }}
                    />
                  </div>
                </>
              )}
            </div>
            <div className="sinit-timer">
              <ClockIcon />
              <span>{formatTime(sessionTimeElapsed)}</span>
            </div>
          </div>

          {sessionActivities.length === 0 ? (
            <div className="sinit-loading">
              <h2>Carregando...</h2>
            </div>
          ) : (
            renderActivity()
          )}

          <p className="sinit-feedback" role="status" aria-live="polite">
            {answerFeedback === true && (
              <span className="sinit-feedback__ok"><CheckIcon size={18} />Resposta correta!</span>
            )}
            {answerFeedback === false && (
              <span className="sinit-feedback__bad"><CrossIcon size={18} />Resposta incorreta</span>
            )}
          </p>

          <div className="sinit-actions">
            <button
              type="button"
              onClick={handleConfirmAnswer}
              className={`ds-btn ds-btn--lg ${isAnswered ? "ds-btn--secondary" : "ds-btn--primary"} sinit-actions__btn`}
              disabled={!selectedAlternativeId || isAnswered}
            >
              Confirmar Resposta
            </button>
            <button
              type="button"
              onClick={handleNextOrFinish}
              className={`ds-btn ds-btn--lg ${isAnswered ? "ds-btn--primary" : "ds-btn--secondary"} sinit-actions__btn`}
              disabled={!isAnswered}
            >
              {isLastActivity ? "Encerrar Sessão" : "Próxima"}
            </button>
          </div>
        </div>
      </main>

      {showObservationModal && (
        <div className="ds-modal-overlay sinit-obs-overlay">
          <div className="ds-modal sinit-obs" role="dialog" aria-modal="true" aria-labelledby="sinit-obs-title">
            <div className="ds-modal__header">
              <div>
                <h2 id="sinit-obs-title" className="ds-modal__title">Encerramento da Sessão</h2>
                <p className="sinit-obs__subtitle">Registre suas observações clínicas sobre o desempenho do paciente</p>
              </div>
            </div>
            <div className="ds-modal__body">
              <section className="sinit-obs__summary">
                <h3 className="sinit-obs__summary-title">Resumo de Desempenho da Sessão</h3>
                <div className="sinit-obs__stats">
                  <div className="sinit-obs__stat">
                    <span className="sinit-obs__stat-label">Tempo Total</span>
                    <strong className="sinit-obs__stat-value">{timeLabel}</strong>
                  </div>
                  <div className="sinit-obs__stat">
                    <span className="sinit-obs__stat-label">Taxa de acerto</span>
                    <strong className="sinit-obs__stat-value">{accuracyPercent}%</strong>
                  </div>
                  <div className="sinit-obs__stat">
                    <span className="sinit-obs__stat-label">Atividades realizadas</span>
                    <strong className="sinit-obs__stat-value">{totalActivities}</strong>
                  </div>
                </div>
              </section>
              <div className="ds-field">
                <label className="ds-label" htmlFor="sinit-obs-text">
                  Observações da Sessão <span aria-hidden="true" className="sinit-obs__asterisk">*</span>
                </label>
                <textarea
                  id="sinit-obs-text"
                  className="ds-textarea sinit-obs__textarea"
                  value={observationText}
                  onChange={(e) => setObservationText(e.target.value)}
                  placeholder="Descreva aqui o comportamento do paciente..."
                />
              </div>
            </div>
            <div className="ds-modal__footer">
              <button type="button" className="ds-btn ds-btn--secondary" onClick={() => navigate("/home")}>Pular</button>
              <button type="button" className="ds-btn ds-btn--primary" onClick={handleSaveObservation} disabled={!observationText.trim()}>
                Salvar Observação
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SessionInitPage;
