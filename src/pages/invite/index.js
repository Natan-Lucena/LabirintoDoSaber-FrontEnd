import React, { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import logo from "../../assets/images/logo.png";
import { isValidInviteCode, normalizeInviteCode } from "../../api/clinic";
import { getToken, isTokenExpired } from "../../auth/sessionStore";
import "../Login/style.css";
import {
  INVALID_INVITE_MESSAGE,
  InviteCodeForm,
  InvitePreviewCard,
} from "./inviteShared";

export default function InvitePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const paramCode = normalizeInviteCode(params.codigo || "");
  const paramValid = isValidInviteCode(paramCode);

  const [step, setStep] = useState("code");
  const [found, setFound] = useState(null); // { code, preview }
  const [formKey, setFormKey] = useState(0);
  const [fresh, setFresh] = useState(false); // after "Usar outro código": empty form
  const stateError =
    location.state && location.state.inviteError === "INVITE_INVALID"
      ? INVALID_INVITE_MESSAGE
      : "";

  const token = getToken();
  if (token && !isTokenExpired(token)) {
    return (
      <Navigate
        to="/perfil/entrar-equipe"
        replace
        state={paramValid ? { code: paramCode } : undefined}
      />
    );
  }

  function onPreview(code, preview) {
    setFound({ code, preview });
    setStep("preview");
  }

  function useOtherCode() {
    setFound(null);
    setFresh(true);
    setFormKey((k) => k + 1);
    setStep("code");
  }

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <img className="auth-logo" src={logo} alt="Labirinto do Saber" />
        <section className="auth-panel">
          <header className="auth-header">
            <h1 className="auth-title">Tenho um convite</h1>
            <p className="auth-subtitle">
              Digite o código que você recebeu de quem convidou você.
            </p>
          </header>

          {step === "code" || !found ? (
            <InviteCodeForm
              key={formKey}
              idPrefix="inv"
              initialCode={fresh ? "" : paramCode}
              autoPreview={!fresh && paramValid}
              initialError={fresh ? "" : stateError}
              onPreview={onPreview}
            />
          ) : (
            <InvitePreviewCard preview={found.preview}>
              <button
                type="button"
                className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block"
                onClick={() =>
                  navigate("/convite/cadastro", {
                    state: { code: found.code, preview: found.preview },
                  })
                }
              >
                Criar minha conta
              </button>
              <button
                type="button"
                className="ds-btn ds-btn--secondary ds-btn--lg ds-btn--block"
                onClick={() =>
                  navigate("/", { state: { authNotice: "INVITE_EXISTING_ACCOUNT" } })
                }
              >
                Já tenho conta
              </button>
              <button
                type="button"
                className="ds-btn ds-btn--ghost ds-btn--block"
                onClick={useOtherCode}
              >
                Usar outro código
              </button>
            </InvitePreviewCard>
          )}

          {step === "code" || !found ? (
            <footer className="auth-footer">
              <div className="auth-links">
                <Link to="/" className="auth-link">
                  Já tenho conta
                </Link>
                <Link to="/" className="auth-link">
                  Voltar ao login
                </Link>
              </div>
            </footer>
          ) : null}
        </section>
      </div>
    </div>
  );
}
