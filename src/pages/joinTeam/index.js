import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getApiError } from "../../api/client";
import { acceptClinicInvite, isValidInviteCode, normalizeInviteCode } from "../../api/clinic";
import { useSession } from "../../auth/SessionProvider";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import Navbar from "../../components/ui/NavBar";
import { LoadingState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import {
  INVALID_INVITE_MESSAGE,
  InviteCodeForm,
  InvitePreviewCard,
  inviteErrorMessage,
} from "../invite/inviteShared";
import "./style.css";

export default function JoinTeamPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { me, loading, refresh } = useSession();

  const stateCode = normalizeInviteCode((location.state && location.state.code) || "");
  const prefill = isValidInviteCode(stateCode) ? stateCode : "";

  const [found, setFound] = useState(null); // { code, preview }
  const [formKey, setFormKey] = useState(0);
  const [fresh, setFresh] = useState(false);
  const [initialError, setInitialError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onJoin() {
    if (!found || busy) return;
    setBusy(true);
    setError("");
    try {
      const view = await acceptClinicInvite(found.code);
      toast.success(`Você entrou na equipe ${view.clinic.name}`);
      await refresh();
      navigate("/equipe", { replace: true });
    } catch (err) {
      setBusy(false);
      const info = getApiError(err);
      if (info.code === "ALREADY_IN_CLINIC") {
        setError(inviteErrorMessage(err));
        refresh();
      } else if (info.code === "INVITE_INVALID" || info.status === 404) {
        setFound(null);
        setFresh(true);
        setInitialError(INVALID_INVITE_MESSAGE);
        setFormKey((k) => k + 1);
      } else {
        setError(inviteErrorMessage(err));
      }
    }
  }

  function useOtherCode() {
    setFound(null);
    setFresh(true);
    setInitialError("");
    setError("");
    setFormKey((k) => k + 1);
  }

  let content;
  if (loading && !me) {
    content = <LoadingState message="Carregando" />;
  } else if (me && me.clinic) {
    content = (
      <div className="ds-card join-card">
        {error ? (
          <p className="join-error" role="alert">
            {error}
          </p>
        ) : null}
        <p className="join-already">Você já faz parte da equipe {me.clinic.name}.</p>
        <button
          type="button"
          className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block"
          onClick={() => navigate("/equipe")}
        >
          Ver equipe
        </button>
      </div>
    );
  } else {
    content = (
      <div className="ds-card join-card">
        {found ? (
          <>
            {error ? (
              <p className="join-error" role="alert">
                {error}
              </p>
            ) : null}
            <InvitePreviewCard preview={found.preview}>
              <button
                type="button"
                className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block"
                onClick={onJoin}
                disabled={busy}
              >
                {busy ? "Entrando..." : "Entrar na equipe"}
              </button>
              <button
                type="button"
                className="ds-btn ds-btn--ghost ds-btn--block"
                onClick={useOtherCode}
                disabled={busy}
              >
                Usar outro código
              </button>
            </InvitePreviewCard>
          </>
        ) : (
          <InviteCodeForm
            key={formKey}
            idPrefix="join"
            initialCode={fresh ? "" : prefill}
            autoPreview={!fresh && !!prefill}
            initialError={initialError}
            onPreview={(code, preview) => {
              setError("");
              setFound({ code, preview });
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="ds-page join-page">
      <Navbar activePage="profile" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={() => navigate(-1)}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Entrar numa equipe</h1>
            <p className="ds-page-header__subtitle">
              Use o código que você recebeu de quem administra a equipe.
            </p>
          </div>
        </header>
        <section className="ds-section">{content}</section>
      </main>
    </div>
  );
}
