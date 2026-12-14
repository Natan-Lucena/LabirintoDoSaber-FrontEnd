import React, { useState } from "react";
import "./style.css";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import logo from "../../assets/images/logo.png";
import googleIcon from "../../assets/images/Google.png";
import { signInRequest } from "../../api/account";
import { messageFor } from "../../api/client";
import { useSession } from "../../auth/SessionProvider";
import { useAuthNotice } from "../../auth/notices";
import { getToken, isTokenExpired } from "../../auth/sessionStore";

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const PUBLIC_PATHS = ["/", "/register", "/forgotpassword", "/resetpassword"];

function safeTarget(from) {
  if (typeof from !== "string" || !from.startsWith("/") || from.startsWith("//")) {
    return "/home";
  }
  const path = from.split(/[?#]/)[0].toLowerCase();
  if (PUBLIC_PATHS.includes(path) || path.startsWith("/convite")) return "/home";
  return from;
}

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const notice = useAuthNotice();
  const { signIn } = useSession();

  const target = safeTarget(location.state && location.state.from);

  const existing = getToken();
  if (existing && !isTokenExpired(existing)) {
    return <Navigate to={target} replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    if (busy) return;
    setSubmitted(true);
    setFormError("");

    const trimmed = email.trim();
    const next = {};
    if (!trimmed) next.email = "Digite seu e-mail.";
    else if (!EMAIL_RE.test(trimmed)) next.email = "Digite um e-mail válido.";
    if (!password) next.password = "Digite sua senha.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const data = await signInRequest({ email: trimmed, password });
      if (!data.token) {
        setFormError("Não foi possível entrar agora. Tente novamente.");
        setBusy(false);
        return;
      }
      signIn(data.token);
      navigate(target, { replace: true });
    } catch (err) {
      setFormError(
        messageFor(err, {
          401: "E-mail ou senha incorretos.",
          400: "E-mail ou senha incorretos.",
          network: "Não foi possível conectar. Verifique sua internet e tente novamente.",
          timeout: "O servidor demorou para responder. Tente novamente.",
          default: "Não foi possível entrar agora. Tente novamente.",
        })
      );
      setBusy(false);
    }
  };

  const clearField = (name) =>
    setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));

  return (
    <div className="auth-page login-page">
      <main className="auth-shell">
        <img src={logo} alt="Labirinto do Saber Logo" className="auth-logo" />
        <section className="auth-panel" aria-labelledby="login-title">
          {notice && !submitted && (
            <p
              className={`auth-notice${notice.key === "SESSION_EXPIRED" ? " auth-notice--warning" : ""}`}
              role="status"
            >
              {notice.message}
            </p>
          )}

          <header className="auth-header">
            <h1 id="login-title" className="auth-title">Login</h1>
            <p className="auth-subtitle">
              Não tem uma conta?{" "}
              <Link to="/register" className="auth-link">Criar conta</Link>
            </p>
          </header>

          <form className="auth-form" onSubmit={handleLogin} noValidate>
            <div className="ds-field">
              <label className="ds-label" htmlFor="login-email">Email</label>
              <input
                id="login-email"
                className="ds-input ds-input--lg"
                type="email"
                autoComplete="email"
                value={email}
                disabled={busy}
                aria-invalid={errors.email ? "true" : undefined}
                aria-describedby={errors.email ? "login-email-error" : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearField("email");
                }}
              />
              {errors.email && (
                <p id="login-email-error" className="ds-field__error">{errors.email}</p>
              )}
            </div>

            <div className="ds-field">
              <label className="ds-label" htmlFor="login-password">Senha</label>
              <input
                id="login-password"
                className="ds-input ds-input--lg"
                type="password"
                autoComplete="current-password"
                value={password}
                disabled={busy}
                aria-invalid={errors.password ? "true" : undefined}
                aria-describedby={errors.password ? "login-password-error" : undefined}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearField("password");
                }}
              />
              {errors.password && (
                <p id="login-password-error" className="ds-field__error">{errors.password}</p>
              )}
            </div>

            <div className="login-options">
              <div className="login-remember">
                <input type="checkbox" id="remember-me" />
                <label htmlFor="remember-me">Se lembre de mim</label>
              </div>
              <Link to="/forgotPassword" className="auth-link">Esqueceu a senha?</Link>
            </div>

            {formError && <p className="auth-error" role="alert">{formError}</p>}

            <button
              type="submit"
              className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block auth-submit"
              disabled={busy}
            >
              {busy ? "Entrando..." : "Entrar"}
            </button>
          </form>

          <div className="auth-links">
            <Link to="/convite" className="auth-link">Tenho um convite</Link>
          </div>

          <div className="login-divider">
            <span>Ou continue com</span>
          </div>

          <button type="button" className="login-google" aria-label="Entrar com Google">
            <img src={googleIcon} alt="" className="login-google__icon" />
          </button>
        </section>
      </main>
    </div>
  );
}

export default LoginPage;
