import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import "./style.css";
import { updateEducator, updateProfilePicture } from "../../api/account";
import { getApiError, messageFor } from "../../api/client";
import { useSession } from "../../auth/SessionProvider";
import { professionAndRole, roleLabel } from "../../auth/permissions";
import Avatar from "../../components/ui/Avatar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Navbar from "../../components/ui/NavBar";
import { ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const LEN_ERROR = "Informe entre 3 e 100 caracteres.";
const NETWORK = "Sem conexão com a internet. Verifique a rede e tente novamente.";

const Chevron = () => (
  <svg
    className="profile-link__chevron"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M9 6l6 6-6 6" />
  </svg>
);

function lenOk(v) {
  const n = v.trim().length;
  return n >= 3 && n <= 100;
}

function ProfileForm({ me, refresh }) {
  const toast = useToast();
  const [name, setName] = useState(me.name || "");
  const [contact, setContact] = useState(me.contact || "");
  const [profession, setProfession] = useState(me.profession || "");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const changes = {};
  if (name.trim() !== (me.name || "")) changes.newName = name.trim();
  if (contact.trim() && contact.trim() !== (me.contact || "")) changes.newContact = contact.trim();
  if (profession.trim() && profession.trim() !== (me.profession || ""))
    changes.newProfession = profession.trim();
  const dirty = Object.keys(changes).length > 0;

  const submit = async (e) => {
    e.preventDefault();
    if (saving || !dirty) return;
    const next = {};
    if (!lenOk(name)) next.name = LEN_ERROR;
    if (contact.trim() && !lenOk(contact)) next.contact = LEN_ERROR;
    if (profession.trim() && !lenOk(profession)) next.profession = LEN_ERROR;
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await updateEducator(changes);
      await refresh();
      toast.success("Perfil atualizado");
    } catch (err) {
      const { fieldErrors } = getApiError(err);
      const mapped = {};
      if (fieldErrors) {
        if (fieldErrors.newName) mapped.name = LEN_ERROR;
        if (fieldErrors.newContact) mapped.contact = LEN_ERROR;
        if (fieldErrors.newProfession) mapped.profession = LEN_ERROR;
      }
      if (Object.keys(mapped).length) setErrors(mapped);
      else
        setFormError(
          messageFor(err, {
            network: NETWORK,
            default: "Não foi possível salvar o perfil. Tente novamente.",
          })
        );
    } finally {
      setSaving(false);
    }
  };

  const field = (id, label, value, setter, key, extra = {}) => (
    <div className="ds-field">
      <label className="ds-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="ds-input"
        type="text"
        value={value}
        onChange={(e) => setter(e.target.value)}
        aria-invalid={errors[key] ? "true" : undefined}
        aria-describedby={errors[key] ? `${id}-error` : undefined}
        {...extra}
      />
      {errors[key] && (
        <p id={`${id}-error`} className="ds-field__error" role="alert">
          {errors[key]}
        </p>
      )}
    </div>
  );

  return (
    <form className="ds-card profile-form" onSubmit={submit} noValidate>
      {field("profile-name", "Nome", name, setName, "name", { autoComplete: "name" })}
      <div className="ds-field">
        <label className="ds-label" htmlFor="profile-email">
          E-mail
        </label>
        <input
          id="profile-email"
          className="ds-input profile-readonly"
          type="email"
          value={me.email || ""}
          readOnly
          aria-describedby="profile-email-hint"
        />
        <p id="profile-email-hint" className="ds-field__hint">
          O e-mail não pode ser alterado.
        </p>
      </div>
      {field("profile-contact", "Contato", contact, setContact, "contact")}
      {field("profile-profession", "Profissão", profession, setProfession, "profession", {
        placeholder: "Ex.: Psicopedagoga",
      })}

      {formError && (
        <p className="profile-error" role="alert">
          {formError}
        </p>
      )}

      <div className="ds-action-bar profile-actions">
        <button type="submit" className="ds-btn ds-btn--primary" disabled={!dirty || saving}>
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}

export default function Profile() {
  const navigate = useNavigate();
  const toast = useToast();
  const { me, loading, error, refresh, logout } = useSession();
  const fileRef = useRef(null);
  const alive = useRef(true);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [logoutOpen, setLogoutOpen] = useState(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const onPhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file || uploading) return;
    setPhotoError("");
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError("A foto deve ter até 5 MB.");
      return;
    }
    setUploading(true);
    try {
      await updateProfilePicture(file);
      await refresh();
      toast.success("Foto atualizada");
    } catch (err) {
      if (alive.current)
        setPhotoError(
          messageFor(err, {
            network: NETWORK,
            default: "Não foi possível atualizar a foto. Tente novamente.",
          })
        );
    } finally {
      if (alive.current) setUploading(false);
    }
  };

  let content;
  if (!me && error && !loading) {
    content = (
      <ErrorState
        message="Não foi possível carregar o perfil."
        onRetry={refresh}
        retryLabel="Tentar de novo"
      />
    );
  } else if (!me) {
    content = <LoadingState message="Carregando perfil..." />;
  } else {
    content = (
      <div className="ds-stack profile-stack">
        <section className="ds-card profile-head">
          <Avatar src={me.photoUrl} name={me.name} size={88} />
          <div className="profile-head__text">
            <p className="profile-head__name">{me.name}</p>
            <p className="profile-head__meta">{professionAndRole(me)}</p>
            {me.clinic && <p className="profile-head__meta">Equipe {me.clinic.name}</p>}
            <div className="profile-photo">
              <button
                type="button"
                className="ds-btn ds-btn--secondary ds-btn--sm"
                onClick={() => fileRef.current && fileRef.current.click()}
                disabled={uploading}
              >
                {uploading ? "Enviando foto..." : "Trocar foto"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png, image/jpeg"
                className="profile-file-input"
                onChange={onPhoto}
                tabIndex={-1}
                aria-hidden="true"
              />
              <p className="ds-field__hint profile-hint">JPG ou PNG, até 5 MB.</p>
              {photoError && (
                <p className="ds-field__error" role="alert">
                  {photoError}
                </p>
              )}
            </div>
          </div>
        </section>

        <ProfileForm key={`${me.name}|${me.contact}|${me.profession}`} me={me} refresh={refresh} />

        <nav className="ds-card profile-links" aria-label="Conta">
          {me.clinic ? (
            <Link className="profile-link" to="/equipe">
              <span className="profile-link__text">
                <span className="profile-link__label">Equipe</span>
                <span className="profile-link__sub">
                  {me.clinic.name} · {roleLabel(me.clinic.role)}
                </span>
              </span>
              <Chevron />
            </Link>
          ) : (
            <Link className="profile-link" to="/perfil/entrar-equipe">
              <span className="profile-link__text">
                <span className="profile-link__label">Entrar numa equipe</span>
              </span>
              <Chevron />
            </Link>
          )}
          <Link className="profile-link" to="/perfil/trocar-senha">
            <span className="profile-link__text">
              <span className="profile-link__label">Trocar senha</span>
            </span>
            <Chevron />
          </Link>
          <Link className="profile-link" to="/perfil/notificacoes">
            <span className="profile-link__text">
              <span className="profile-link__label">Notificações</span>
              <span className="profile-link__sub">Preferências do celular</span>
            </span>
            <Chevron />
          </Link>
          <Link className="profile-link" to="/ajuda">
            <span className="profile-link__text">
              <span className="profile-link__label">Ajuda</span>
            </span>
            <Chevron />
          </Link>
        </nav>

        <button
          type="button"
          className="ds-btn ds-btn--danger-soft ds-btn--block profile-logout"
          onClick={() => setLogoutOpen(true)}
        >
          Sair
        </button>
      </div>
    );
  }

  return (
    <div className="ds-page profile-page">
      <Navbar activePage="profile" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={() => navigate(-1)}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Perfil</h1>
          </div>
        </header>
        {content}
      </main>

      <ConfirmDialog
        open={logoutOpen}
        title="Sair da conta?"
        message="Você precisará entrar de novo com seu e-mail e senha."
        cancelLabel="Cancelar"
        confirmLabel="Confirmar saída"
        tone="danger"
        onConfirm={() => {
          setLogoutOpen(false);
          logout();
        }}
        onCancel={() => setLogoutOpen(false)}
      />
    </div>
  );
}
