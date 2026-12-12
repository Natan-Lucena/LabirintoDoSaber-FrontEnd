import React, { useState } from "react";
import "./style.css";
import { Link, useNavigate } from "react-router-dom";

import logo from "../../assets/images/logo.png";
import { register } from "../../api/account";
import { getApiError, messageFor } from "../../api/client";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

function Field({ id, label, error, hint, children }) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="ds-field register-field">
      <label className="ds-label" htmlFor={id}>{label}</label>
      {children({
        id,
        "aria-invalid": error ? "true" : undefined,
        "aria-describedby": describedBy || undefined,
      })}
      {hint && !error && <p id={`${id}-hint`} className="ds-field__hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="ds-field__error">{error}</p>}
    </div>
  );
}

function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [exists, setExists] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const edit = (setter, field) => (e) => {
    setter(e.target.value);
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
    setFormError("");
    setExists(false);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (busy) return;
    setFormError("");
    setExists(false);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const next = {};
    if (trimmedName.length < 3 || trimmedName.length > 100) {
      next.name = "Informe entre 3 e 100 caracteres.";
    }
    if (!EMAIL_RE.test(trimmedEmail)) next.email = "Digite um e-mail válido.";
    if (password.length < 6 || password.length > 100) {
      next.password = "A senha deve ter entre 6 e 100 caracteres.";
    }
    if (password !== confirm) next.confirm = "As senhas não conferem.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await register({ name: trimmedName, email: trimmedEmail, password });
      navigate("/", { replace: true, state: { authNotice: "ACCOUNT_CREATED" } });
    } catch (err) {
      const apiErr = getApiError(err);
      if (apiErr.code === "EDUCATOR_ALREADY_EXISTS") {
        setExists(true);
        setFormError("Já existe uma conta com este e-mail.");
      } else if (apiErr.status === 400 && apiErr.isValidation) {
        const fe = {};
        ["name", "email", "password"].forEach((f) => {
          if (apiErr.fieldErrors && apiErr.fieldErrors[f]) fe[f] = apiErr.fieldErrors[f];
        });
        if (Object.keys(fe).length) {
          setErrors(fe);
        } else {
          setFormError("Verifique os dados informados e tente novamente.");
        }
      } else {
        setFormError(
          messageFor(err, {
            network: "Não foi possível conectar. Verifique sua internet e tente novamente.",
            timeout: "Não foi possível conectar. Verifique sua internet e tente novamente.",
            default: "Não foi possível criar a conta. Tente novamente.",
          })
        );
      }
      setBusy(false);
    }
  };

  return (
    <div className="auth-page register-page">
      <main className="auth-shell">
        <img src={logo} alt="Labirinto do Saber Logo" className="auth-logo" />
        <section className="auth-panel" aria-labelledby="register-title">
          <header className="auth-header">
            <h1 id="register-title" className="auth-title">Criar Conta</h1>
            <p className="auth-subtitle">
              Já possui uma conta? <Link to="/" className="auth-link">Login</Link>
            </p>
          </header>

          <form className="auth-form" onSubmit={handleRegister} noValidate>
            <Field id="register-name" label="Nome completo" error={errors.name}>
              {(a) => (
                <input {...a} className="ds-input ds-input--lg" type="text" autoComplete="name"
                  value={name} disabled={busy} onChange={edit(setName, "name")} />
              )}
            </Field>
            <Field id="register-email" label="E-mail" error={errors.email}>
              {(a) => (
                <input {...a} className="ds-input ds-input--lg" type="email" autoComplete="email"
                  value={email} disabled={busy} onChange={edit(setEmail, "email")} />
              )}
            </Field>
            <Field id="register-password" label="Senha" error={errors.password} hint="Mínimo de 6 caracteres">
              {(a) => (
                <input {...a} className="ds-input ds-input--lg" type="password" autoComplete="new-password"
                  value={password} disabled={busy} onChange={edit(setPassword, "password")} />
              )}
            </Field>
            <Field id="register-confirm" label="Confirmar senha" error={errors.confirm}>
              {(a) => (
                <input {...a} className="ds-input ds-input--lg" type="password" autoComplete="new-password"
                  value={confirm} disabled={busy} onChange={edit(setConfirm, "confirm")} />
              )}
            </Field>

            {formError && (
              <p className="auth-error" role="alert">
                {formError}
                {exists && (
                  <>
                    {" "}
                    <Link to="/" className="auth-link register-login-link">Ir para o login</Link>
                  </>
                )}
              </p>
            )}

            <button
              type="submit"
              className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block auth-submit"
              disabled={busy}
            >
              {busy ? "Criando conta..." : "Criar conta"}
            </button>
          </form>

          <div className="auth-links">
            <Link to="/convite" className="auth-link">Tenho um convite</Link>
          </div>
        </section>
      </main>
    </div>
  );
}

export default RegisterPage;
