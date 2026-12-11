import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import "./style.css";
import {
  createClinic,
  getClinic,
  listClinicInvites,
  removeClinicMember,
  renameClinic,
  revokeClinicInvite,
  updateClinicMemberRole,
} from "../../api/clinic";
import { getApiError, messageFor } from "../../api/client";
import { useSession } from "../../auth/SessionProvider";
import { permissionsFor, roleLabel } from "../../auth/permissions";
import Avatar from "../../components/ui/Avatar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Modal from "../../components/ui/Modal";
import Navbar from "../../components/ui/NavBar";
import { ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import StatusBadge from "../../components/ui/StatusBadge";
import { useToast } from "../../components/ui/Toast";
import { formatDateShort } from "../../lib/dates";
import InviteCard from "./InviteCard";

const NAME_ERROR = "Informe entre 2 e 80 caracteres.";
const FORBIDDEN = "Só a administração da equipe pode fazer isso.";

function validName(value) {
  const n = String(value || "").trim().length;
  return n >= 2 && n <= 80;
}

function memberLine(m) {
  return m.profession ? `${m.profession} · ${roleLabel(m.role)}` : roleLabel(m.role);
}

export default function TeamPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { me, userId, refresh } = useSession();
  const myId = (me && me.id) || userId || null;

  const [status, setStatus] = useState("loading"); // loading | ready | none | error
  const [view, setView] = useState(null);
  const [invites, setInvites] = useState({ status: "idle", list: [] });

  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createError, setCreateError] = useState("");
  const [createBusy, setCreateBusy] = useState(false);

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameName, setRenameName] = useState("");
  const [renameError, setRenameError] = useState("");
  const [renameBusy, setRenameBusy] = useState(false);

  const [managed, setManaged] = useState(null); // member whose menu is open
  const [pending, setPending] = useState(null); // { type, member?, invite?, role? }
  const [pendingBusy, setPendingBusy] = useState(false);

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const loadClinic = useCallback(async () => {
    try {
      const data = await getClinic();
      if (!alive.current) return;
      setView(data);
      setStatus("ready");
    } catch (err) {
      if (!alive.current) return;
      if (getApiError(err).code === "NOT_IN_CLINIC") {
        setView(null);
        setStatus("none");
      } else {
        setStatus("error");
      }
    }
  }, []);

  useEffect(() => {
    loadClinic();
  }, [loadClinic]);

  const role = (me && me.clinic && me.clinic.role) || (view && view.myRole) || null;
  const perms = permissionsFor(view && role ? { role } : null);
  const isAdmin = status === "ready" && perms.canManageTeam;

  const loadInvites = useCallback(async () => {
    setInvites((prev) => ({ ...prev, status: "loading" }));
    try {
      const list = await listClinicInvites();
      if (alive.current) setInvites({ status: "ready", list });
    } catch (err) {
      if (alive.current) setInvites((prev) => ({ ...prev, status: "error" }));
    }
  }, []);

  useEffect(() => {
    if (isAdmin) loadInvites();
  }, [isAdmin, loadInvites]);

  const applyView = (data) => {
    setView(data);
    setStatus("ready");
  };

  // Maps write errors to copy + the recovery refetches the contract asks for.
  const handleWriteError = useCallback(
    (err, kind) => {
      const code = getApiError(err).code;
      const message = messageFor(err, {
        FORBIDDEN_ROLE: kind === "invite" ? "Só a administração da equipe pode convidar." : FORBIDDEN,
        TOO_MANY_INVITES:
          "A equipe já tem 20 convites ativos. Revogue algum antes de criar outro.",
        LAST_ADMIN:
          "A equipe precisa de pelo menos um administrador(a). Promova outra pessoa antes.",
        MEMBER_NOT_FOUND: "Este membro já saiu da equipe.",
        INVITE_NOT_FOUND: "Este convite já não existe.",
        ALREADY_IN_CLINIC: "Você já faz parte de uma equipe.",
        NOT_IN_CLINIC: "Você não faz parte de uma equipe.",
        network: "Sem conexão com a internet. Verifique a rede e tente novamente.",
        default: "Não foi possível concluir. Tente novamente.",
      });
      if (code === "FORBIDDEN_ROLE" || code === "ALREADY_IN_CLINIC" || code === "NOT_IN_CLINIC") {
        loadClinic();
        refresh();
      } else if (code === "MEMBER_NOT_FOUND") {
        loadClinic();
      } else if (code === "INVITE_NOT_FOUND") {
        loadInvites();
      }
      return message;
    },
    [loadClinic, loadInvites, refresh]
  );

  const writeError = useCallback(
    (err, kind) => {
      toast.error(handleWriteError(err, kind));
    },
    [handleWriteError, toast]
  );

  /* ---------- create ---------- */
  const submitCreate = async (e) => {
    e.preventDefault();
    if (createBusy) return;
    if (!validName(createName)) {
      setCreateError(NAME_ERROR);
      return;
    }
    setCreateError("");
    setCreateBusy(true);
    try {
      const data = await createClinic(createName);
      toast.success("Equipe criada");
      applyView(data);
      setCreateOpen(false);
      setCreateName("");
      refresh();
    } catch (err) {
      const fe = getApiError(err).fieldErrors;
      if (fe && fe.name) setCreateError(NAME_ERROR);
      else setCreateError(handleWriteError(err, "create"));
    } finally {
      if (alive.current) setCreateBusy(false);
    }
  };

  /* ---------- rename ---------- */
  const openRename = () => {
    setRenameName(view ? view.clinic.name : "");
    setRenameError("");
    setRenameOpen(true);
  };

  const submitRename = async (e) => {
    e.preventDefault();
    if (renameBusy) return;
    if (!validName(renameName)) {
      setRenameError(NAME_ERROR);
      return;
    }
    setRenameError("");
    setRenameBusy(true);
    try {
      const data = await renameClinic(renameName);
      applyView(data);
      setRenameOpen(false);
      toast.success("Nome atualizado");
      refresh();
    } catch (err) {
      const fe = getApiError(err).fieldErrors;
      if (fe && fe.name) setRenameError(NAME_ERROR);
      else {
        setRenameOpen(false);
        writeError(err, "rename");
      }
    } finally {
      if (alive.current) setRenameBusy(false);
    }
  };

  /* ---------- confirmations ---------- */
  const confirmCopy = () => {
    if (!pending) return {};
    const clinicName = view ? view.clinic.name : "";
    switch (pending.type) {
      case "role":
        return {
          title: "Mudar papel",
          message: `Mudar o papel de ${pending.member.name} para ${roleLabel(pending.role)}?`,
          confirmLabel: "Mudar papel",
          tone: "primary",
        };
      case "remove":
        return {
          title: "Remover da equipe",
          message: `Remover ${pending.member.name} da equipe? Os pacientes dele(a) continuam com ele(a), e os compartilhamentos com a equipe são desfeitos.`,
          confirmLabel: "Remover",
          tone: "danger",
        };
      case "leave":
        return {
          title: "Sair da equipe",
          message: `Sair da equipe ${clinicName}? Seus pacientes continuam com você, e os compartilhamentos são desfeitos.`,
          confirmLabel: "Sair da equipe",
          tone: "danger",
        };
      case "revoke":
        return {
          title: "Revogar convite",
          message: `Revogar o convite ${pending.invite.code}? Quem recebeu não conseguirá mais usá-lo.`,
          confirmLabel: "Revogar",
          tone: "danger",
        };
      default:
        return {};
    }
  };

  const runPending = async () => {
    if (!pending || pendingBusy) return;
    setPendingBusy(true);
    const current = pending;
    try {
      if (current.type === "role") {
        const data = await updateClinicMemberRole(current.member.educatorId, current.role);
        applyView(data);
        toast.success("Papel atualizado");
      } else if (current.type === "remove") {
        await removeClinicMember(current.member.educatorId);
        await loadClinic();
        toast.success("Membro removido");
      } else if (current.type === "leave") {
        await removeClinicMember(myId);
        toast.success("Você saiu da equipe");
        setView(null);
        setStatus("none");
        setInvites({ status: "idle", list: [] });
        refresh();
      } else if (current.type === "revoke") {
        await revokeClinicInvite(current.invite.id);
        toast.success("Convite revogado");
        loadInvites();
      }
      if (alive.current) setPending(null);
    } catch (err) {
      if (alive.current) setPending(null);
      writeError(err, current.type);
    } finally {
      if (alive.current) setPendingBusy(false);
    }
  };

  const copy = confirmCopy();

  /* ---------- render ---------- */
  const header = (
    <header className="ds-page-header">
      <div className="ds-page-header__text">
        <button type="button" className="ds-back-link" onClick={() => navigate(-1)}>
          <BackChevronIcon />
          <span>Voltar</span>
        </button>
        <h1 className="ds-page-header__title">Equipe e convites</h1>
        <p className="ds-page-header__subtitle">Gestão da clínica</p>
      </div>
    </header>
  );

  let body;
  if (status === "loading") {
    body = <LoadingState message="Carregando a equipe" />;
  } else if (status === "error") {
    body = (
      <ErrorState
        message="Não foi possível carregar a equipe."
        onRetry={() => {
          setStatus("loading");
          loadClinic();
        }}
        retryLabel="Tentar de novo"
      />
    );
  } else if (status === "none") {
    body = (
      <section className="ds-card team-none">
        <p className="team-none__text">Você ainda não faz parte de uma equipe.</p>
        {!createOpen && (
          <button
            type="button"
            className="ds-btn ds-btn--primary ds-btn--lg"
            onClick={() => setCreateOpen(true)}
          >
            Criar equipe
          </button>
        )}
        {createOpen && (
          <form className="team-none__form" onSubmit={submitCreate} noValidate>
            <div className="ds-field">
              <label className="ds-label" htmlFor="team-create-name">
                Nome da clínica
              </label>
              <input
                id="team-create-name"
                className="ds-input ds-input--lg"
                type="text"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                aria-invalid={createError ? "true" : undefined}
                aria-describedby={createError ? "team-create-error" : undefined}
                autoFocus
              />
              {createError && (
                <p id="team-create-error" className="ds-field__error" role="alert">
                  {createError}
                </p>
              )}
            </div>
            <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg" disabled={createBusy}>
              {createBusy ? "Criando..." : "Criar"}
            </button>
          </form>
        )}
        <p className="ds-text-muted team-none__help">
          Recebeu um código? Use 'Entrar numa equipe' no seu perfil.{" "}
          <Link className="ds-link" to="/perfil/entrar-equipe">
            Entrar numa equipe
          </Link>
        </p>
      </section>
    );
  } else if (view) {
    const members = view.members || [];
    body = (
      <div className="ds-split team-split">
        <div className="ds-stack team-main">
          <div className="team-clinic">
            <h2 className="team-clinic__name">{view.clinic.name}</h2>
            {isAdmin && (
              <button type="button" className="ds-btn ds-btn--secondary" onClick={openRename}>
                Renomear
              </button>
            )}
          </div>

          <section className="ds-card team-members" aria-labelledby="team-members-title">
            <h2 id="team-members-title" className="ds-section-title">
              Profissionais ativos · {members.length}
            </h2>
            <ul className="team-list">
              {members.map((m) => {
                const self = !!myId && m.educatorId === myId;
                return (
                  <li key={m.educatorId} className="team-member">
                    <Avatar src={m.photoUrl} name={m.name} size={44} />
                    <div className="team-member__info">
                      <p className="team-member__name">
                        {m.name}
                        {self ? " (você)" : ""}
                      </p>
                      <p className="team-member__meta">{memberLine(m)}</p>
                    </div>
                    <div className="team-member__side">
                      <StatusBadge tone="success">Ativo</StatusBadge>
                      {isAdmin && !self && (
                        <button
                          type="button"
                          className="ds-btn ds-btn--secondary ds-btn--sm"
                          onClick={() => setManaged(m)}
                          aria-label={`Gerenciar ${m.name}`}
                        >
                          Gerenciar
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {perms.canLeaveTeam && (
            <button
              type="button"
              className="ds-btn ds-btn--danger-soft team-leave"
              onClick={() => setPending({ type: "leave" })}
            >
              Sair da equipe
            </button>
          )}
        </div>

        {isAdmin && (
          <aside className="ds-stack team-aside">
            <InviteCard onChanged={loadInvites} onWriteError={writeError} />

            <section className="ds-card team-invites" aria-labelledby="team-invites-title">
              <h2 id="team-invites-title" className="ds-section-title">
                Convites ativos
              </h2>
              {invites.status === "loading" && invites.list.length === 0 && (
                <LoadingState message="Carregando convites" />
              )}
              {invites.status === "error" && (
                <ErrorState
                  message="Não foi possível carregar os convites."
                  onRetry={loadInvites}
                  retryLabel="Tentar de novo"
                />
              )}
              {invites.status === "ready" && invites.list.length === 0 && (
                <p className="ds-text-muted">Nenhum convite ativo</p>
              )}
              {invites.list.length > 0 && invites.status !== "error" && (
                <ul className="team-list">
                  {invites.list.map((inv) => (
                    <li key={inv.id} className="team-invite-row">
                      <div className="team-invite-row__info">
                        <p className="team-invite-row__code">{inv.code}</p>
                        <p className="team-member__meta">
                          {roleLabel(inv.role)} · Vale até {formatDateShort(inv.expiresAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="ds-btn ds-btn--danger-soft ds-btn--sm"
                        onClick={() => setPending({ type: "revoke", invite: inv })}
                        aria-label={`Revogar convite ${inv.code}`}
                      >
                        Revogar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        )}
      </div>
    );
  }

  const managedNewRole = managed ? (managed.role === "ADMIN" ? "PROFESSIONAL" : "ADMIN") : null;

  return (
    <div className="ds-page team-page">
      <Navbar activePage="resources" />
      <main className="ds-container">
        {header}
        {body}
      </main>

      <Modal
        open={renameOpen}
        onClose={() => !renameBusy && setRenameOpen(false)}
        title="Nome da clínica"
        size="sm"
        dismissible={!renameBusy}
        footer={
          <>
            <button
              type="button"
              className="ds-btn ds-btn--secondary"
              onClick={() => setRenameOpen(false)}
              disabled={renameBusy}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="team-rename-form"
              className="ds-btn ds-btn--primary"
              disabled={renameBusy}
            >
              {renameBusy ? "Salvando..." : "Salvar"}
            </button>
          </>
        }
      >
        <form id="team-rename-form" onSubmit={submitRename} noValidate>
          <div className="ds-field">
            <label className="ds-label" htmlFor="team-rename-name">
              Nome da clínica
            </label>
            <input
              id="team-rename-name"
              className="ds-input"
              type="text"
              value={renameName}
              onChange={(e) => setRenameName(e.target.value)}
              aria-invalid={renameError ? "true" : undefined}
              aria-describedby={renameError ? "team-rename-error" : undefined}
            />
            {renameError && (
              <p id="team-rename-error" className="ds-field__error" role="alert">
                {renameError}
              </p>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        open={!!managed}
        onClose={() => setManaged(null)}
        title={managed ? managed.name : ""}
        size="sm"
      >
        {managed && (
          <div className="team-manage">
            <button
              type="button"
              className="ds-btn ds-btn--secondary ds-btn--block"
              onClick={() => {
                setPending({ type: "role", member: managed, role: managedNewRole });
                setManaged(null);
              }}
            >
              {managed.role === "PROFESSIONAL" ? "Tornar administrador(a)" : "Tornar profissional"}
            </button>
            <button
              type="button"
              className="ds-btn ds-btn--danger-soft ds-btn--block"
              onClick={() => {
                setPending({ type: "remove", member: managed });
                setManaged(null);
              }}
            >
              Remover da equipe
            </button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!pending}
        title={copy.title}
        message={copy.message}
        confirmLabel={copy.confirmLabel}
        cancelLabel="Cancelar"
        tone={copy.tone}
        busy={pendingBusy}
        onConfirm={runPending}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
