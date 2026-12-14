// Banner shown at the top of an archived patient's detail (gap-e5 §6.5).
import React from "react";
import { formatDate } from "../../lib/dates";
import "./PatientDetail.css";

export default function ArchivedBanner({ student, canReactivate, busy, onReactivate }) {
  const when = student?.archivedAt ? formatDate(student.archivedAt) : "";
  return (
    <section className="ds-card pd-archived" aria-label="Paciente arquivado">
      <div className="pd-archived__text">
        <p className="pd-archived__title">{when ? `Arquivado em ${when}` : "Paciente arquivado"}</p>
        <p className="pd-archived__sub">Os registros continuam disponíveis para consulta.</p>
      </div>
      {canReactivate && (
        <button
          type="button"
          className="ds-btn ds-btn--secondary pd-archived__btn"
          onClick={onReactivate}
          disabled={busy}
        >
          Reativar paciente
        </button>
      )}
    </section>
  );
}

export { ArchivedBanner };
