// Tutorial detail (gap-e5 §10.1). Route /ajuda/:tutorialId. The API has no detail route:
// the tutorial is found by id in GET /help/tutorials.
import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import {
  canPlayVideoUrl,
  durationMinutes,
  playableVideoUrl,
  useHelpTutorials,
} from "./helpShared";
import "./style.css";

function TutorialVideo({ url, title }) {
  const [failed, setFailed] = useState(() => !canPlayVideoUrl(url));
  if (failed) {
    return (
      <p className="help-video-error" role="status">
        Não foi possível tocar o vídeo agora.
      </p>
    );
  }
  return (
    <div className="help-video">
      <video
        className="help-video__el"
        src={url}
        controls
        preload="metadata"
        playsInline
        aria-label={`Vídeo: ${title}`}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

export default function TutorialDetailPage() {
  const navigate = useNavigate();
  const { tutorialId } = useParams();
  const { status, items, reload } = useHelpTutorials();
  const tutorial = items.find((t) => String(t.id) === String(tutorialId));

  const back = () => navigate("/ajuda");

  let content;
  if (status === "loading") {
    content = <LoadingState message="Carregando tutoriais" />;
  } else if (status === "error") {
    content = (
      <ErrorState
        message="Não foi possível carregar a central de ajuda."
        onRetry={reload}
        retryLabel="Tentar de novo"
      />
    );
  } else if (!tutorial) {
    content = (
      <EmptyState
        title="Tutorial não encontrado"
        actions={
          <button type="button" className="ds-btn ds-btn--primary" onClick={back}>
            Voltar
          </button>
        }
      />
    );
  } else {
    const videoUrl = playableVideoUrl(tutorial);
    const steps = Array.isArray(tutorial.steps) ? tutorial.steps.filter(Boolean) : [];
    const minutes = durationMinutes(tutorial.durationSeconds);
    content = (
      <article className="help-detail">
        {videoUrl && <TutorialVideo key={videoUrl} url={videoUrl} title={tutorial.title} />}
        <div className="ds-card help-detail__card">
          <p className="help-detail__meta">{minutes} min</p>
          {tutorial.description && <p className="help-detail__desc">{tutorial.description}</p>}
          {steps.length > 0 && (
            <section aria-labelledby="help-steps-title" className="help-steps">
              <h2 id="help-steps-title" className="help-steps__title">Passo a passo</h2>
              <ol className="help-steps__list">
                {steps.map((s, i) => (
                  // Steps are plain strings without ids; the server order is stable.
                  // eslint-disable-next-line react/no-array-index-key
                  <li key={i} className="help-steps__item">
                    <span className="help-steps__num" aria-hidden="true">{i + 1}</span>
                    <span className="help-steps__text">{s}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="ds-page help-page">
      <Navbar activePage="resources" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={back}>
              <BackChevronIcon />
              <span>Central de ajuda</span>
            </button>
            <h1 className="ds-page-header__title help-detail__title">
              {tutorial ? tutorial.title : "Tutorial"}
            </h1>
          </div>
        </header>
        {content}
      </main>
    </div>
  );
}
