import React, { useCallback, useEffect, useRef, useState } from "react";
import "./style.css";
import { Link, useNavigate } from "react-router-dom";

import logo from "../../assets/images/logo.png";
import {
  generateResetToken,
  resetPassword,
  verifyResetToken,
} from "../../api/account";
import { getApiError, messageFor } from "../../api/client";

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const COOLDOWN_S = 60;
const STEP_TITLES = { 1: "Recuperar senha", 2: "Digite o código", 3: "Nova senha" };
const STEP_LABELS = ["Email", "Código", "Senha"];

const ERROR_COPY = {
  TOO_MANY_REQUESTS:
    "Muitas solicitações de código. Aguarde alguns minutos e tente de novo.",
  INVALID_TOKEN: "Código inválido. Confira os 6 dígitos e tente novamente.",
  EXPIRED_TOKEN: "Código vencido. Solicite um novo código.",
  PASSWORD_SAME_AS_OLD: "A nova senha não pode ser igual à anterior.",
  TOO_MANY_ATTEMPTS:
    "Muitas tentativas incorretas. Solicite um novo código para continuar.",
  network: "Não foi possível conectar. Verifique sua internet e tente novamente.",
  timeout: "Não foi possível conectar. Verifique sua internet e tente novamente.",
  default: "Não foi possível concluir. Tente novamente.",
};

function LockIcon() {
  return (
    <div className="auth-lock">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="5" y="11" width="14" height="10" rx="1" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7 8C7 5.23858 9.23858 3 12 3V3C14.7614 3 17 5.23858 17 8V11H7V8Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [info, setInfo] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const titleRef = useRef(null);
  const mounted = useRef(false);

  // Cooldown ticker (1 s), kept alive across steps.
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  // Move focus to the step title when the step changes.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (titleRef.current) titleRef.current.focus();
  }, [step]);

  const trimmedEmail = email.trim();

  const goTo = useCallback((next) => {
    setStep(next);
    setFieldError("");
  }, []);

  const requestCode = async ({ resend }) => {
    if (busy || cooldown > 0) return;
    if (!EMAIL_RE.test(trimmedEmail)) {
      setFieldError("Digite um e-mail válido.");
      return;
    }
    setBusy(true);
    setFormError("");
    setInfo("");
    try {
      await generateResetToken(trimmedEmail);
      setCooldown(COOLDOWN_S);
      setCode("");
      if (resend) setInfo("Enviamos um novo código.");
      goTo(2);
    } catch (err) {
      setFormError(messageFor(err, ERROR_COPY));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = (e) => {
    e.preventDefault();
    // Coming back during the cooldown: keep the code step reachable without a new request.
    requestCode({ resend: false });
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!/^\d{6}$/.test(code)) {
      setFieldError("Digite o código de 6 dígitos.");
      return;
    }
    setBusy(true);
    setFormError("");
    setInfo("");
    try {
      await verifyResetToken({ email: trimmedEmail, token: code });
      setVerified(true);
      goTo(3);
    } catch (err) {
      setFormError(messageFor(err, ERROR_COPY));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (busy || !verified) return;
    if (password.length < 6 || password.length > 100) {
      setFieldError("A senha deve ter entre 6 e 100 caracteres.");
      return;
    }
    if (password !== confirm) {
      setFieldError("As senhas não conferem.");
      return;
    }
    setBusy(true);
    setFormError("");
    try {
      await resetPassword({ email: trimmedEmail, token: code, newPassword: password });
      navigate("/", { replace: true, state: { authNotice: "PASSWORD_RESET" } });
    } catch (err) {
      const message = messageFor(err, ERROR_COPY);
      if (["INVALID_TOKEN", "EXPIRED_TOKEN", "TOO_MANY_ATTEMPTS"].includes(getApiError(err).code)) {
        setCode("");
        setVerified(false);
        setPassword("");
        setConfirm("");
        goTo(2);
      }
      setFormError(message);
      setBusy(false);
    }
  };

  const changeEmail = () => {
    setCode("");
    setVerified(false);
    setFormError("");
    setInfo("");
    goTo(1);
  };

  const onEmail = (e) => {
    setEmail(e.target.value);
    setFieldError("");
    setFormError("");
  };

  const onCode = (e) => {
    setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
    setFieldError("");
    setFormError("");
    setInfo("");
  };

  const clearErrors = () => {
    setFieldError("");
    setFormError("");
  };

  const pwType = showPw ? "text" : "password";

  return (
    <div className="auth-page forgot-page">
      <main className="auth-shell">
        <img src={logo} alt="Labirinto do Saber Logo" className="auth-logo" />
        <section className="auth-panel" aria-labelledby="forgot-title">
          <header className="auth-header">
            <LockIcon />
            <h1 id="forgot-title" className="auth-title" tabIndex={-1} ref={titleRef}>
              {STEP_TITLES[step]}
            </h1>
            <ol className="auth-steps" aria-label="Etapas">
              {STEP_LABELS.map((label, i) => {
                const n = i + 1;
                const done = n < step;
                return (
                  <li
                    key={label}
                    className={done ? "is-done" : undefined}
                    aria-current={n === step ? "step" : undefined}
                  >
                    <span className="auth-steps__dot" aria-hidden="true">
                      {done ? "✓" : n}
                    </span>
                    {label}
                  </li>
                );
              })}
            </ol>
          </header>

          {step === 1 && (
            <form className="auth-form" onSubmit={handleEmailSubmit} noValidate>
              <p className="auth-info">Digite seu email para receber o código</p>
              <div className="ds-field">
                <label className="ds-label" htmlFor="forgot-email">Email</label>
                <input
                  id="forgot-email"
                  className="ds-input ds-input--lg"
                  type="email"
                  autoComplete="email"
                  placeholder="seu@email.com"
                  value={email}
                  disabled={busy}
                  aria-invalid={fieldError ? "true" : undefined}
                  aria-describedby={fieldError ? "forgot-email-error" : undefined}
                  onChange={onEmail}
                />
                {fieldError && (
                  <p id="forgot-email-error" className="ds-field__error">{fieldError}</p>
                )}
              </div>
              {cooldown > 0 && (
                <p className="auth-info forgot-wait" role="status">
                  Aguarde {cooldown} s para solicitar um novo código.
                </p>
              )}
              {formError && <p className="auth-error" role="alert">{formError}</p>}
              <button
                type="submit"
                className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block auth-submit"
                disabled={busy || cooldown > 0}
              >
                {busy ? "Enviando..." : "Enviar código"}
              </button>
              {cooldown > 0 && (
                <button
                  type="button"
                  className="ds-btn ds-btn--ghost ds-btn--block auth-ghost"
                  onClick={() => goTo(2)}
                >
                  Já tenho o código
                </button>
              )}
            </form>
          )}

          {step === 2 && (
            <form className="auth-form" onSubmit={handleVerify} noValidate>
              <p className="auth-info">
                Se o e-mail tiver cadastro, enviamos um código de 6 dígitos para {trimmedEmail}.
              </p>
              {info && <p className="auth-info forgot-wait" role="status">{info}</p>}
              <div className="ds-field">
                <label className="ds-label" htmlFor="forgot-code">Código</label>
                <input
                  id="forgot-code"
                  className="ds-input ds-input--lg forgot-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  disabled={busy}
                  aria-invalid={fieldError ? "true" : undefined}
                  aria-describedby={fieldError ? "forgot-code-error" : undefined}
                  onChange={onCode}
                />
                {fieldError && (
                  <p id="forgot-code-error" className="ds-field__error">{fieldError}</p>
                )}
              </div>
              {formError && <p className="auth-error" role="alert">{formError}</p>}
              <button
                type="submit"
                className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block auth-submit"
                disabled={busy}
              >
                {busy ? "Verificando..." : "Verificar código"}
              </button>
              <button
                type="button"
                className="ds-btn ds-btn--secondary ds-btn--block auth-ghost"
                disabled={busy || cooldown > 0}
                onClick={() => requestCode({ resend: true })}
              >
                {cooldown > 0 ? `Reenviar código em ${cooldown} s` : "Reenviar código"}
              </button>
              <button
                type="button"
                className="ds-btn ds-btn--ghost ds-btn--block auth-ghost"
                onClick={changeEmail}
                disabled={busy}
              >
                Alterar e-mail
              </button>
            </form>
          )}

          {step === 3 && verified && (
            <form className="auth-form" onSubmit={handleReset} noValidate>
              <div className="auth-badge">
                <span className="ds-badge">Código verificado</span>
              </div>
              <p className="auth-info">Código verificado! Agora crie uma nova senha segura</p>
              <div className="ds-field">
                <label className="ds-label" htmlFor="forgot-password">Nova senha</label>
                <input
                  id="forgot-password"
                  className="ds-input ds-input--lg"
                  type={pwType}
                  autoComplete="new-password"
                  value={password}
                  disabled={busy}
                  aria-describedby={fieldError ? "forgot-password-hint forgot-password-error" : "forgot-password-hint"}
                  aria-invalid={fieldError ? "true" : undefined}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearErrors();
                  }}
                />
                <p id="forgot-password-hint" className="ds-field__hint">Mínimo de 6 caracteres</p>
              </div>
              <div className="ds-field forgot-gap">
                <label className="ds-label" htmlFor="forgot-confirm">Confirmar nova senha</label>
                <input
                  id="forgot-confirm"
                  className="ds-input ds-input--lg"
                  type={pwType}
                  autoComplete="new-password"
                  value={confirm}
                  disabled={busy}
                  aria-invalid={fieldError ? "true" : undefined}
                  aria-describedby={fieldError ? "forgot-password-error" : undefined}
                  onChange={(e) => {
                    setConfirm(e.target.value);
                    clearErrors();
                  }}
                />
                {fieldError && (
                  <p id="forgot-password-error" className="ds-field__error">{fieldError}</p>
                )}
              </div>
              <button
                type="button"
                className="ds-btn ds-btn--ghost ds-btn--sm auth-ghost"
                aria-pressed={showPw}
                onClick={() => setShowPw((v) => !v)}
              >
                {showPw ? "Ocultar senha" : "Mostrar senha"}
              </button>
              {formError && <p className="auth-error forgot-gap" role="alert">{formError}</p>}
              <button
                type="submit"
                className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block auth-submit"
                disabled={busy}
              >
                {busy ? "Salvando..." : "Redefinir senha"}
              </button>
            </form>
          )}

          <div className="auth-footer">
            <Link to="/" className="ds-btn ds-btn--ghost ds-btn--block">Voltar ao login</Link>
          </div>
        </section>
      </main>
    </div>
  );
}

export default ForgotPasswordPage;
