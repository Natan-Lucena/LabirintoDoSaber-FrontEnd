import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./style.css";

import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { useToast } from "../../components/ui/Toast";
import { useSession } from "../../auth/SessionProvider";
import { changePassword } from "../../api/account";
import { getApiError, messageFor } from "../../api/client";

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { signIn } = useSession();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const edit = (setter, field) => (e) => {
    setter(e.target.value);
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
    setFormError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy || done) return;
    setFormError("");

    const found = {};
    if (!current) found.current = "Informe a senha atual.";
    if (next.length < 6 || next.length > 100) {
      found.next = "A senha deve ter entre 6 e 100 caracteres.";
    }
    if (next !== confirm) found.confirm = "As senhas não conferem.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const data = await changePassword({ currentPassword: current, newPassword: next });
      if (data.token) signIn(data.token);
      setDone(true);
      toast.success("Senha alterada");
      timerRef.current = window.setTimeout(() => navigate(-1), 1200);
    } catch (err) {
      const code = getApiError(err).code;
      if (code === "INVALID_CURRENT_PASSWORD") {
        setErrors({ current: "A senha atual está incorreta." });
      } else if (code === "PASSWORD_SAME_AS_OLD") {
        setErrors({ next: "A nova senha não pode ser igual à anterior." });
      } else {
        setFormError(
          messageFor(err, {
            network: "Sem conexão com a internet. Verifique a rede e tente novamente.",
            timeout: "Sem conexão com a internet. Verifique a rede e tente novamente.",
            default: "Não foi possível trocar a senha. Tente novamente.",
          })
        );
      }
      setBusy(false);
    }
  };

  const type = show ? "text" : "password";
  const disabled = busy || done;

  return (
    <div className="ds-page chpw-page">
      <Navbar activePage="profile" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={() => navigate(-1)}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Trocar senha</h1>
            <p className="ds-page-header__subtitle">
              Depois da troca, outros aparelhos conectados precisarão entrar de novo.
            </p>
          </div>
        </header>

        <form className="ds-card chpw-form" onSubmit={handleSubmit} noValidate>
          <div className="ds-field">
            <label className="ds-label" htmlFor="chpw-current">Senha atual</label>
            <input
              id="chpw-current"
              className="ds-input"
              type={type}
              autoComplete="current-password"
              value={current}
              disabled={disabled}
              aria-invalid={errors.current ? "true" : undefined}
              aria-describedby={errors.current ? "chpw-current-error" : undefined}
              onChange={edit(setCurrent, "current")}
            />
            {errors.current && (
              <p id="chpw-current-error" className="ds-field__error">{errors.current}</p>
            )}
          </div>

          <div className="ds-field">
            <label className="ds-label" htmlFor="chpw-new">Nova senha</label>
            <input
              id="chpw-new"
              className="ds-input"
              type={type}
              autoComplete="new-password"
              value={next}
              disabled={disabled}
              aria-invalid={errors.next ? "true" : undefined}
              aria-describedby={errors.next ? "chpw-new-hint chpw-new-error" : "chpw-new-hint"}
              onChange={edit(setNext, "next")}
            />
            <p id="chpw-new-hint" className="ds-field__hint">Mínimo de 6 caracteres</p>
            {errors.next && (
              <p id="chpw-new-error" className="ds-field__error">{errors.next}</p>
            )}
          </div>

          <div className="ds-field">
            <label className="ds-label" htmlFor="chpw-confirm">Confirmar nova senha</label>
            <input
              id="chpw-confirm"
              className="ds-input"
              type={type}
              autoComplete="new-password"
              value={confirm}
              disabled={disabled}
              aria-invalid={errors.confirm ? "true" : undefined}
              aria-describedby={errors.confirm ? "chpw-confirm-error" : undefined}
              onChange={edit(setConfirm, "confirm")}
            />
            {errors.confirm && (
              <p id="chpw-confirm-error" className="ds-field__error">{errors.confirm}</p>
            )}
          </div>

          <button
            type="button"
            className="ds-btn ds-btn--ghost ds-btn--sm chpw-toggle"
            aria-pressed={show}
            onClick={() => setShow((v) => !v)}
          >
            {show ? "Ocultar senhas" : "Mostrar senhas"}
          </button>

          {formError && <p className="chpw-error" role="alert">{formError}</p>}

          <div className="ds-action-bar">
            <button type="button" className="ds-btn ds-btn--secondary" onClick={() => navigate(-1)}>
              Cancelar
            </button>
            <button type="submit" className="ds-btn ds-btn--primary" disabled={disabled}>
              {busy ? "Trocando..." : "Trocar senha"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
