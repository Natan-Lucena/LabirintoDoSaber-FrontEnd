// Push notification preferences (gap-e5 §10.2, NOT-02 web subset). Route /perfil/notificacoes.
// These switches only affect the notifications of the mobile app; the in-app list keeps everything.
// The web never registers push tokens.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "../../api/notificationPreferences";
import "./style.css";

const KIND_LABELS = [
  ["APPOINTMENTS_TODAY", "Atendimentos de hoje", "Resumo dos atendimentos do dia."],
  ["EVOLUTION_PENDING", "Evoluções pendentes", "Sessões que ainda não têm evolução registrada."],
  ["PLAN_REVIEW_DUE", "Revisões de plano", "Planos com data de revisão chegando."],
  ["SCALE_DRAFT_STALE", "Escalas em rascunho", "Aplicações de escala que ficaram sem concluir."],
];

const SAVE_ERROR = "Não foi possível salvar. Tente de novo.";

function Switch({ id, checked, disabled, onChange, label, description }) {
  const descId = description ? `${id}-desc` : undefined;
  return (
    <div className={`np-row${disabled ? " is-disabled" : ""}`}>
      <div className="np-row__text">
        <label htmlFor={id} className="np-row__label">{label}</label>
        {description && <p id={descId} className="np-row__desc">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={descId}
        disabled={disabled}
        className="np-switch"
        onClick={() => onChange(!checked)}
      >
        <span className="np-switch__thumb" aria-hidden="true" />
      </button>
    </div>
  );
}

export default function NotificationPreferencesPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("loading");
  const [prefs, setPrefs] = useState(null);
  const [saveError, setSaveError] = useState("");
  const savedRef = useRef(null); // last state confirmed by the server
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const data = await getNotificationPreferences();
      savedRef.current = data;
      setPrefs(data);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Optimistic update; on failure revert to the last server state.
  const save = async (patch, optimistic) => {
    const id = ++reqRef.current;
    setSaveError("");
    setPrefs(optimistic);
    try {
      const data = await updateNotificationPreferences(patch);
      savedRef.current = data;
      if (id === reqRef.current) setPrefs(data);
    } catch {
      if (id === reqRef.current) {
        setPrefs(savedRef.current);
        setSaveError(SAVE_ERROR);
      }
    }
  };

  const togglePush = (value) =>
    save({ pushEnabled: value }, { ...prefs, pushEnabled: value });

  const toggleKind = (kind, value) =>
    save(
      { kinds: { [kind]: value } },
      { ...prefs, kinds: { ...(prefs.kinds || {}), [kind]: value } }
    );

  let content;
  if (status === "loading") {
    content = <LoadingState message="Carregando" />;
  } else if (status === "error" || !prefs) {
    content = (
      <ErrorState
        message="Não foi possível carregar as preferências."
        onRetry={load}
        retryLabel="Tentar de novo"
      />
    );
  } else {
    const kinds = prefs.kinds || {};
    content = (
      <>
        <p className="np-intro">
          Estas opções controlam as notificações do app Labirinto do Saber no seu celular.
          A lista de notificações aqui no site continua mostrando tudo.
        </p>

        {saveError && (
          <p className="np-error" role="alert">{saveError}</p>
        )}

        <section className="ds-card np-card np-card--push" aria-label="Notificações no celular">
          <Switch
            id="np-push"
            label="Receber notificações no celular"
            checked={!!prefs.pushEnabled}
            onChange={togglePush}
          />
        </section>

        <section className="ds-section" aria-labelledby="np-kinds-title">
          <h2 id="np-kinds-title" className="ds-section-title">O que avisar</h2>
          {!prefs.pushEnabled && (
            <p className="np-hint">Ative as notificações no celular para escolher os avisos.</p>
          )}
          <div className="ds-card np-card">
            {KIND_LABELS.map(([kind, label, description]) => (
              <Switch
                key={kind}
                id={`np-${kind.toLowerCase()}`}
                label={label}
                description={description}
                checked={kinds[kind] !== false}
                disabled={!prefs.pushEnabled}
                onChange={(v) => toggleKind(kind, v)}
              />
            ))}
          </div>
        </section>
      </>
    );
  }

  return (
    <div className="ds-page np-page">
      <Navbar activePage="profile" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={() => navigate(-1)}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Notificações</h1>
            <p className="ds-page-header__subtitle">Preferências do celular</p>
          </div>
        </header>
        {content}
      </main>
    </div>
  );
}
