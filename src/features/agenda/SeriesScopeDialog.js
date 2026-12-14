import React from "react";

import Modal from "../../components/ui/Modal";
import "./agenda-form.css";

const TITLES = {
  edit: "Alterar só este atendimento ou este e os seguintes?",
  cancel: "Cancelar só este atendimento ou este e os seguintes?",
};

export default function SeriesScopeDialog({
  open,
  action = "edit",
  followingNote,
  busy = false,
  onThis,
  onFollowing,
  onBack,
}) {
  return (
    <Modal open={open} onClose={busy ? undefined : onBack} title={TITLES[action] || TITLES.edit} size="sm" dismissible={!busy}>
      <div className="agf-scope">
        {action === "cancel" && followingNote ? (
          <p className="agf-scope__note">{followingNote}</p>
        ) : null}
        <button
          type="button"
          className="ds-btn ds-btn--primary ds-btn--block"
          disabled={busy}
          onClick={onThis}
        >
          Só este
        </button>
        <button
          type="button"
          className="ds-btn ds-btn--secondary ds-btn--block"
          disabled={busy}
          onClick={onFollowing}
        >
          Este e os seguintes
        </button>
        <button
          type="button"
          className="ds-btn ds-btn--ghost ds-btn--block"
          disabled={busy}
          onClick={onBack}
        >
          Voltar
        </button>
      </div>
    </Modal>
  );
}
