import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./WhoFollowsSection.css";
import Avatar from "../../components/ui/Avatar";
import Modal from "../../components/ui/Modal";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/Toast";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import { useSession } from "../../auth/SessionProvider";
import { patientPermissions, roleLabel } from "../../auth/permissions";
import { getApiError } from "../../api/client";
import { messageFor } from "../../api/errors";
import {
  listStudentShares,
  shareStudent,
  unshareStudent,
  transferStudent,
  getClinicView,
} from "../../api/students";
import { formatDateShort } from "../../lib/dates";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isMe(member, me, userId) {
  if (!member) return false;
  if (userId != null && String(member.educatorId) === String(userId)) return true;
  return !!(me?.email && member.email && String(member.email).toLowerCase() === String(me.email).toLowerCase());
}

function memberSub(m) {
  const role = roleLabel(m.role);
  const prof = (m.profession || "").trim();
  return prof ? `${prof} · ${role}` : role;
}

/** Loads the clinic members each time `active` turns true. */
function useMembers(active) {
  const [state, setState] = useState({ status: "idle", members: [] });
  const load = useCallback(async () => {
    setState({ status: "loading", members: [] });
    try {
      const view = await getClinicView();
      setState({ status: "ok", members: view?.members || [] });
    } catch (err) {
      setState({ status: "error", members: [] });
    }
  }, []);
  useEffect(() => {
    if (active) load();
  }, [active, load]);
  return [state, load];
}

function MemberButton({ member, onPick }) {
  return (
    <button type="button" className="wfs-member" onClick={() => onPick(member)}>
      <Avatar src={member.photoUrl} name={member.name} size={40} />
      <span className="wfs-member-text">
        <span className="wfs-member-name">{member.name}</span>
        {memberSub(member) && <span className="wfs-member-sub">{memberSub(member)}</span>}
      </span>
    </button>
  );
}

export default function WhoFollowsSection({ student, onTransferred, onAccessLost }) {
  const { me, userId } = useSession();
  const toast = useToast();
  const p = patientPermissions(student, me?.clinic);
  const studentId = student?.id;
  const patientName = student?.name || "o paciente";

  const [shares, setShares] = useState([]);
  const [status, setStatus] = useState("loading");
  const mountedRef = useRef(true);
  const accessLostRef = useRef(onAccessLost);
  accessLostRef.current = onAccessLost;

  const [shareOpen, setShareOpen] = useState(false);
  const [picked, setPicked] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const [transferOpen, setTransferOpen] = useState(false);
  const [transferTarget, setTransferTarget] = useState(null); // { name, email }
  const [transferConfirm, setTransferConfirm] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [transferError, setTransferError] = useState("");

  const [membersState, reloadMembers] = useMembers(shareOpen || transferOpen);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const list = await listStudentShares(studentId);
      if (!mountedRef.current) return;
      setShares(list);
      setStatus("ok");
    } catch (err) {
      if (!mountedRef.current) return;
      const code = getApiError(err).status;
      if (code === 403 || code === 404) {
        if (accessLostRef.current) accessLostRef.current();
      }
      setStatus("error");
    }
  }, [studentId]);

  useEffect(() => {
    mountedRef.current = true;
    if (studentId) load();
    return () => {
      mountedRef.current = false;
    };
  }, [studentId, load]);

  const refetchSilently = async () => {
    try {
      const list = await listStudentShares(studentId);
      if (mountedRef.current) setShares(list);
    } catch (err) {
      /* keep what we have */
    }
  };

  const handleActionError = (err) => {
    const e = getApiError(err);
    if (e.code === "NOT_IN_SAME_CLINIC") {
      toast.error("Esta pessoa não está mais na sua equipe.");
      reloadMembers();
    } else if (e.status === 403) {
      toast.error("Só quem cadastrou o paciente pode mudar quem acompanha.");
    } else {
      toast.error(messageFor(err));
    }
  };

  const confirmShare = async () => {
    if (!picked) return;
    setBusy(true);
    try {
      const list = await shareStudent(studentId, picked.educatorId);
      setShares(list);
      setPicked(null);
      setShareOpen(false);
      toast.success("Paciente compartilhado");
    } catch (err) {
      setPicked(null);
      handleActionError(err);
    } finally {
      setBusy(false);
    }
  };

  const confirmRemove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      const list = await unshareStudent(studentId, removing.educatorId);
      setShares(list);
      setRemoving(null);
      toast.success("Acesso removido");
    } catch (err) {
      const e = getApiError(err);
      setRemoving(null);
      if (e.code === "SHARE_NOT_FOUND") {
        await refetchSilently();
        toast.success("Acesso removido");
      } else {
        handleActionError(err);
      }
    } finally {
      setBusy(false);
    }
  };

  const openTransfer = () => {
    setTransferTarget(null);
    setEmailInput("");
    setTransferError("");
    setTransferOpen(true);
  };

  const closeTransfer = () => {
    if (busy) return;
    setTransferOpen(false);
    setTransferConfirm(false);
  };

  const submitTransfer = (event) => {
    event.preventDefault();
    setTransferError("");
    if (me?.clinic) {
      if (!transferTarget) {
        setTransferError("Escolha quem será o novo responsável.");
        return;
      }
    } else {
      const value = emailInput.trim();
      if (!EMAIL_RE.test(value)) {
        setTransferError("Digite um e-mail válido.");
        return;
      }
      setTransferTarget({ name: "", email: value });
    }
    setTransferConfirm(true);
  };

  const doTransfer = async () => {
    const target = transferTarget;
    if (!target) return;
    setBusy(true);
    try {
      const updated = await transferStudent(studentId, target.email);
      setTransferConfirm(false);
      setTransferOpen(false);
      toast.success("Paciente transferido");
      if (onTransferred) onTransferred(updated);
    } catch (err) {
      const e = getApiError(err);
      setTransferConfirm(false);
      const byCode = {
        NEW_EDUCATOR_NOT_FOUND: "Não encontramos um profissional com este e-mail.",
        NOT_IN_SAME_CLINIC: "Esta pessoa não faz parte da sua equipe.",
        STUDENT_NOT_ASSIGNED_TO_CURRENT_EDUCATOR: "Só quem cadastrou o paciente pode transferi-lo.",
      };
      if (byCode[e.code]) setTransferError(byCode[e.code]);
      else if (e.fieldErrors && e.fieldErrors.newEducatorEmail) setTransferError("Digite um e-mail válido.");
      else if (e.status === 400 && e.code === "VALIDATION_ERROR") setTransferError("Digite um e-mail válido.");
      else setTransferError(messageFor(err));
    } finally {
      setBusy(false);
    }
  };

  const meMembers = (members) => members.filter((m) => !isMe(m, me, userId));
  const sharedIds = new Set(shares.map((s) => String(s.educatorId)));
  const candidates = meMembers(membersState.members).filter((m) => !sharedIds.has(String(m.educatorId)));
  const transferCandidates = meMembers(membersState.members);

  function renderRows() {
    if (status === "loading") return <LoadingState message="Carregando" />;
    if (status === "error") {
      return <ErrorState message="Não foi possível carregar quem acompanha." onRetry={load} retryLabel="Tentar de novo" />;
    }
    return (
      <>
        <ul className="wfs-list">
          {p.isOwner ? (
            <li className="wfs-row">
              <Avatar src={me?.photoUrl} name={me?.name} size={40} />
              <div className="wfs-row-text">
                <span className="wfs-name">Você</span>
                <span className="wfs-sub">Responsável pelo cadastro</span>
              </div>
            </li>
          ) : (
            <li className="wfs-row">
              <Avatar name={student?.ownerName} size={40} />
              <div className="wfs-row-text">
                <span className="wfs-name">{student?.ownerName || "Responsável"}</span>
                <span className="wfs-sub">Responsável</span>
              </div>
            </li>
          )}
          {shares.map((s) => {
            const mine = userId != null && String(s.educatorId) === String(userId);
            const meta = [roleLabel(s.role), s.sharedAt ? `desde ${formatDateShort(s.sharedAt)}` : ""]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={s.educatorId} className="wfs-row">
                <Avatar name={s.name} size={40} />
                <div className="wfs-row-text">
                  <span className="wfs-name">{mine && !p.isOwner ? "Você" : s.name}</span>
                  {meta && <span className="wfs-sub">{meta}</span>}
                </div>
                {p.isOwner && (
                  <button
                    type="button"
                    className="ds-btn ds-btn--danger-soft ds-btn--sm"
                    onClick={() => setRemoving(s)}
                  >
                    Remover acesso
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {p.isOwner && shares.length === 0 && (
          <p className="wfs-note">Só você acompanha este paciente.</p>
        )}
        {p.isOwner && !me?.clinic && (
          <p className="wfs-note">Entre numa equipe para compartilhar este paciente.</p>
        )}
      </>
    );
  }

  function renderMembersList(list, emptyNode, onPick) {
    if (membersState.status === "idle" || membersState.status === "loading") {
      return <LoadingState message="Carregando a equipe" />;
    }
    if (membersState.status === "error") {
      return (
        <ErrorState
          message="Não foi possível carregar a equipe."
          onRetry={reloadMembers}
          retryLabel="Tentar de novo"
        />
      );
    }
    if (list.length === 0) return emptyNode;
    return (
      <ul className="wfs-members">
        {list.map((m) => (
          <li key={m.educatorId}>
            <MemberButton member={m} onPick={onPick} />
          </li>
        ))}
      </ul>
    );
  }

  const transferName = transferTarget?.name || transferTarget?.email || "";

  return (
    <section className="ds-card wfs-section" aria-labelledby="wfs-title">
      <div className="ds-card__header">
        <h2 id="wfs-title" className="ds-card__title">Quem acompanha</h2>
        {p.canShare && status === "ok" && (
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => setShareOpen(true)}>
            Compartilhar
          </button>
        )}
      </div>

      {renderRows()}

      {p.canTransfer && status === "ok" && (
        <div className="wfs-footer">
          <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={openTransfer}>
            Transferir paciente
          </button>
        </div>
      )}

      <Modal
        open={shareOpen && !picked}
        onClose={() => setShareOpen(false)}
        title="Compartilhar com…"
        size="sm"
      >
        {renderMembersList(
          candidates,
          <p className="wfs-note">
            Ninguém mais na equipe. Convide em Recursos → Equipe e convites.{" "}
            <Link className="ds-link" to="/equipe">Equipe e convites</Link>
          </p>,
          setPicked
        )}
      </Modal>

      <ConfirmDialog
        open={!!picked}
        title="Compartilhar paciente?"
        message={`Compartilhar ${patientName} com ${picked?.name || ""}? Ela(e) poderá ver e registrar sessões, evoluções, planos, avaliações e relatórios.`}
        confirmLabel="Compartilhar"
        cancelLabel="Cancelar"
        busy={busy}
        onConfirm={confirmShare}
        onCancel={() => setPicked(null)}
      />

      <ConfirmDialog
        open={!!removing}
        tone="danger"
        title="Remover acesso?"
        message={`Remover o acesso de ${removing?.name || ""} a ${patientName}? Os registros que ela(e) fez continuam no prontuário.`}
        confirmLabel="Remover acesso"
        cancelLabel="Cancelar"
        busy={busy}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />

      <Modal
        open={transferOpen && !transferConfirm}
        onClose={closeTransfer}
        title="Transferir paciente"
        size="sm"
        footer={
          <>
            <button type="button" className="ds-btn ds-btn--secondary" onClick={closeTransfer}>
              Cancelar
            </button>
            <button type="submit" form="wfs-transfer-form" className="ds-btn ds-btn--primary">
              Transferir
            </button>
          </>
        }
      >
        <form id="wfs-transfer-form" className="wfs-transfer" onSubmit={submitTransfer} noValidate>
          <p className="ds-text-muted wfs-transfer-text">
            O novo responsável passa a ser dono do cadastro. Você perde o acesso a este paciente e todos os
            compartilhamentos são desfeitos.
          </p>
          {me?.clinic ? (
            <>
              {membersState.status === "ok" && transferCandidates.length > 0 ? (
                <div role="radiogroup" aria-label="Novo responsável" className="wfs-members">
                  {transferCandidates.map((m) => {
                    const selected = transferTarget?.email === m.email;
                    return (
                      <button
                        key={m.educatorId}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`wfs-member${selected ? " is-selected" : ""}`}
                        onClick={() => {
                          setTransferTarget({ name: m.name, email: m.email });
                          setTransferError("");
                        }}
                      >
                        <Avatar src={m.photoUrl} name={m.name} size={40} />
                        <span className="wfs-member-text">
                          <span className="wfs-member-name">{m.name}</span>
                          {memberSub(m) && <span className="wfs-member-sub">{memberSub(m)}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                renderMembersList(
                  transferCandidates,
                  <p className="wfs-note">Ninguém mais na equipe para receber o paciente.</p>,
                  () => {}
                )
              )}
            </>
          ) : (
            <div className="ds-field">
              <label htmlFor="wfs-transfer-email" className="ds-label">E-mail do novo responsável</label>
              <input
                id="wfs-transfer-email"
                type="email"
                className="ds-input"
                autoComplete="off"
                value={emailInput}
                aria-invalid={transferError ? "true" : undefined}
                aria-describedby={transferError ? "wfs-transfer-error" : undefined}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  setTransferError("");
                }}
              />
            </div>
          )}
          {transferError && (
            <p id="wfs-transfer-error" className="ds-field__error" role="alert">
              {transferError}
            </p>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={transferConfirm}
        tone="danger"
        title={`Transferir ${patientName}?`}
        message={`${patientName} passa a ser de ${transferName}. Você deixará de ver este paciente.`}
        confirmLabel="Transferir"
        cancelLabel="Cancelar"
        busy={busy}
        onConfirm={doTransfer}
        onCancel={() => setTransferConfirm(false)}
      />
    </section>
  );
}

export { WhoFollowsSection };
