import React, { useState } from "react";

import { createClinicInvite } from "../../api/clinic";
import { useToast } from "../../components/ui/Toast";
import { copyToClipboard, shareText } from "../../lib/share";
import { formatDateShort } from "../../lib/dates";

const ROLE_OPTIONS = [
  { value: "PROFESSIONAL", label: "Profissional" },
  { value: "ADMIN", label: "Administrador(a)" },
];

const SHARE_TITLE = "Convite para a equipe";
const SHARE_FAIL = "Não foi possível abrir o compartilhamento.";

export default function InviteCard({ onChanged, onWriteError }) {
  const toast = useToast();
  const [role, setRole] = useState("PROFESSIONAL");
  const [invite, setInvite] = useState(null);
  const [busy, setBusy] = useState(false);
  const [shareError, setShareError] = useState("");

  const share = async (target) => {
    setShareError("");
    try {
      const result = await shareText({ title: SHARE_TITLE, text: target.shareMessage });
      if (result === "copied") toast.success("Mensagem copiada");
    } catch (err) {
      setShareError(SHARE_FAIL);
    }
  };

  const handleCreate = async () => {
    if (busy) return;
    setBusy(true);
    setShareError("");
    let created = null;
    try {
      created = await createClinicInvite(role);
    } catch (err) {
      onWriteError(err, "invite");
      setBusy(false);
      return;
    }
    setInvite(created);
    onChanged();
    await share(created);
    setBusy(false);
  };

  const handleShareAgain = async () => {
    if (busy || !invite) return;
    setBusy(true);
    await share(invite);
    setBusy(false);
  };

  const handleCopyCode = async () => {
    if (!invite) return;
    try {
      const ok = await copyToClipboard(invite.code);
      if (ok) toast.success("Código copiado");
      else toast.error("Não foi possível copiar o código.");
    } catch (err) {
      toast.error("Não foi possível copiar o código.");
    }
  };

  const handleReset = () => {
    setInvite(null);
    setShareError("");
  };

  return (
    <section className="ds-card team-invite" aria-labelledby="team-invite-title">
      <h2 id="team-invite-title" className="ds-section-title team-invite__title">
        Convide um profissional
      </h2>

      {!invite && (
        <>
          <div
            className="ds-segmented ds-segmented--block"
            role="radiogroup"
            aria-label="Papel do convidado"
          >
            {ROLE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={role === opt.value}
                className={`ds-segmented__item${role === opt.value ? " is-active" : ""}`}
                onClick={() => setRole(opt.value)}
                disabled={busy}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="ds-btn ds-btn--primary ds-btn--block"
            onClick={handleCreate}
            disabled={busy}
          >
            {busy ? "Criando convite..." : "Compartilhar convite"}
          </button>
        </>
      )}

      {invite && (
        <div className="team-invite__result">
          <p className="team-invite__code" aria-label="Código do convite">
            {invite.code}
          </p>
          <p className="ds-text-muted team-invite__expires">
            Vale até {formatDateShort(invite.expiresAt)}
          </p>
          {shareError && (
            <p className="ds-field__error" role="alert">
              {shareError}
            </p>
          )}
          <div className="team-invite__actions">
            <button
              type="button"
              className="ds-btn ds-btn--primary"
              onClick={handleShareAgain}
              disabled={busy}
            >
              Compartilhar de novo
            </button>
            <button type="button" className="ds-btn ds-btn--secondary" onClick={handleCopyCode}>
              Copiar código
            </button>
            <button type="button" className="ds-btn ds-btn--ghost" onClick={handleReset}>
              Novo convite
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
