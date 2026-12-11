// Central de ajuda (gap-e5 §10.1, AJD-01). Route /ajuda.
import React from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import {
  ChevronRightIcon,
  PlayIcon,
  durationMinutes,
  splitFeatured,
  useHelpTutorials,
} from "./helpShared";
import "./style.css";

function FeaturedCard({ tutorial }) {
  const minutes = durationMinutes(tutorial.durationSeconds);
  return (
    <Link
      to={`/ajuda/${encodeURIComponent(tutorial.id)}`}
      className="help-featured"
      aria-label={`Comece por aqui: ${tutorial.title}, ${minutes} ${minutes === 1 ? "minuto" : "minutos"}`}
    >
      <div className="help-featured__media" aria-hidden="true">
        {tutorial.thumbnailUrl ? (
          <img src={tutorial.thumbnailUrl} alt="" className="help-featured__img" />
        ) : null}
        <span className="help-featured__play">
          <PlayIcon />
        </span>
      </div>
      <div className="help-featured__body">
        <p className="help-featured__eyebrow">COMECE POR AQUI · {minutes} MIN</p>
        <h2 className="help-featured__title">{tutorial.title}</h2>
        {tutorial.description && <p className="help-featured__text">{tutorial.description}</p>}
      </div>
    </Link>
  );
}

function TutorialRow({ tutorial, index }) {
  const minutes = durationMinutes(tutorial.durationSeconds);
  return (
    <li>
      <Link
        to={`/ajuda/${encodeURIComponent(tutorial.id)}`}
        className="help-row"
        aria-label={`Tutorial ${index}: ${tutorial.title}, ${minutes} ${minutes === 1 ? "minuto" : "minutos"}`}
      >
        <span className="help-row__number" aria-hidden="true">{index}</span>
        <span className="help-row__body">
          <span className="help-row__title">{tutorial.title}</span>
          {tutorial.description && <span className="help-row__desc">{tutorial.description}</span>}
        </span>
        <span className="help-row__duration" aria-hidden="true">{minutes} min</span>
        <span className="help-row__chevron" aria-hidden="true"><ChevronRightIcon /></span>
      </Link>
    </li>
  );
}

export default function HelpPage() {
  const navigate = useNavigate();
  const { status, items, reload } = useHelpTutorials();
  const { featured, rest } = splitFeatured(items);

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
  } else if (!items.length) {
    content = (
      <EmptyState
        title="Nenhum tutorial por aqui"
        text="Os tutoriais ainda não foram publicados."
      />
    );
  } else {
    content = (
      <>
        {featured && (
          <section className="ds-section" aria-label="Comece por aqui">
            <FeaturedCard tutorial={featured} />
          </section>
        )}
        {rest.length > 0 && (
          <section className="ds-section" aria-labelledby="help-list-title">
            <h2 id="help-list-title" className="ds-section-title">Tutoriais essenciais</h2>
            <ol className="ds-card help-list">
              {rest.map((t, i) => (
                <TutorialRow key={t.id} tutorial={t} index={i + 1} />
              ))}
            </ol>
          </section>
        )}
      </>
    );
  }

  return (
    <div className="ds-page help-page">
      <Navbar activePage="resources" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={() => navigate(-1)}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Central de ajuda</h1>
            <p className="ds-page-header__subtitle">Aprenda no seu ritmo</p>
          </div>
        </header>
        {content}
      </main>
    </div>
  );
}
