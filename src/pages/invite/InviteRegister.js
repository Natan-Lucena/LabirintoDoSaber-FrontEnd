import React, { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import logo from "../../assets/images/logo.png";
import { getApiError } from "../../api/client";
import { register, signInRequest } from "../../api/account";
import { isValidInviteCode, normalizeInviteCode } from "../../api/clinic";
import { roleLabel } from "../../auth/permissions";
import { useSession } from "../../auth/SessionProvider";
import "../Login/style.css";
import { inviteErrorMessage } from "./inviteShared";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate({ name, email, password, confirm }) {
  const errors = {};
  const n = name.trim().length;
  if (n < 3 || n > 100) errors.name = "Informe entre 3 e 100 caracteres.";
  if (!EMAIL_RE.test(email.trim())) errors.email = "Digite um e-mail válido.";
  if (password.length < 6 || password.length > 100)
    errors.password = "A senha deve ter entre 6 e 100 caracteres.";
  if (confirm !== password) errors.confirm = "As senhas não conferem.";
  return errors;
}

export default function InviteRegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useSession();
  const state = location.state || {};
  const code = normalizeInviteCode(state.code || "");
  const preview = state.preview || null;

  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [existing, setExisting] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!isValidInviteCode(code)) return <Navigate to="/convite" replace />;

  function set(field) {
    return (e) => {
      const value = e.target.value;
      setForm((f) => ({ ...f, [field]: value }));
      setErrors((er) => (er[field] ? { ...er, [field]: undefined } : er));
    };
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const found = validate(form);
    setFormError("");
    setExisting(false);
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }
    setErrors({});
    setBusy(true);
    const email = form.email.trim();
    try {
      await register({
        name: form.name.trim(),
        email,
        password: form.password,
        inviteCode: code,
      });
    } catch (err) {
      setBusy(false);
      const info = getApiError(err);
      if (info.code === "INVITE_INVALID" || info.status === 404) {
        navigate("/convite", { replace: true, state: { inviteError: "INVITE_INVALID" } });
        return;
      }
      if (info.code === "EDUCATOR_ALREADY_EXISTS") {
        setExisting(true);
        setFormError(inviteErrorMessage(err));
        return;
      }
      if (info.status === 400 && info.fieldErrors && Object.keys(info.fieldErrors).length) {
        const fe = {};
        if (info.fieldErrors.name) fe.name = "Informe entre 3 e 100 caracteres.";
        if (info.fieldErrors.email) fe.email = "Digite um e-mail válido.";
        if (info.fieldErrors.password)
          fe.password = "A senha deve ter entre 6 e 100 caracteres.";
        if (Object.keys(fe).length) {
          setErrors(fe);
          return;
        }
      }
      setFormError(inviteErrorMessage(err));
      return;
    }
    try {
      const res = await signInRequest({ email, password: form.password });
      if (!res.token) throw new Error("no token");
      signIn(res.token);
      navigate("/home", { replace: true });
    } catch {
      navigate("/", { replace: true, state: { authNotice: "ACCOUNT_CREATED" } });
    }
  }

  function field(id, label, props, hint) {
    const err = errors[id];
    const describedBy = err ? `inv-${id}-error` : hint ? `inv-${id}-hint` : undefined;
    return (
      <div className="ds-field">
        <label className="ds-label" htmlFor={`inv-${id}`}>
          {label}
        </label>
        <input
          id={`inv-${id}`}
          className="ds-input ds-input--lg"
          value={form[id]}
          onChange={set(id)}
          aria-invalid={err ? "true" : undefined}
          aria-describedby={describedBy}
          disabled={busy}
          {...props}
        />
        {hint && !err ? (
          <p id={`inv-${id}-hint`} className="ds-field__hint">
            {hint}
          </p>
        ) : null}
        {err ? (
          <p id={`inv-${id}-error`} className="ds-field__error" role="alert">
            {err}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <img className="auth-logo" src={logo} alt="Labirinto do Saber" />
        <section className="auth-panel">
          <header className="auth-header">
            <h1 className="auth-title">Criar minha conta</h1>
          </header>

          {preview ? (
            <p className="inv-summary">
              Equipe {preview.clinicName} · {roleLabel(preview.role)}
            </p>
          ) : null}

          <form className="auth-form" onSubmit={onSubmit} noValidate>
            {field("name", "Nome", { type: "text", autoComplete: "name" })}
            {field("email", "E-mail", {
              type: "email",
              autoComplete: "email",
              inputMode: "email",
            })}
            {field(
              "password",
              "Senha",
              { type: "password", autoComplete: "new-password" },
              "Mínimo de 6 caracteres"
            )}
            {field("confirm", "Confirmar senha", {
              type: "password",
              autoComplete: "new-password",
            })}

            {formError ? (
              <p className="auth-error" role="alert">
                {formError}
              </p>
            ) : null}
            {existing ? (
              <button
                type="button"
                className="ds-btn ds-btn--secondary ds-btn--lg ds-btn--block"
                onClick={() =>
                  navigate("/", { state: { authNotice: "INVITE_EXISTING_ACCOUNT" } })
                }
              >
                Ir para o login
              </button>
            ) : null}

            <button
              type="submit"
              className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block auth-submit"
              disabled={busy}
            >
              {busy ? "Criando conta..." : "Criar conta"}
            </button>
            <button
              type="button"
              className="ds-btn ds-btn--ghost ds-btn--block auth-ghost"
              onClick={() => navigate("/convite")}
              disabled={busy}
            >
              Usar outro código
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
