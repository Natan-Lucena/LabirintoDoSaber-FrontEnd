// "Pendências" card of the patient detail (gap-e5 §6.4). Renders nothing when there are none.
// The parent owns the overview (and refetches it on mount / focus); this component only shows it.
import React from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../components/ui/Toast";
import { followPending, pendingLabel, visiblePendings } from "./overview";
import "./PatientDetail.css";

const Chevron = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M9 6l6 6-6 6" />
  </svg>
);

export default function PendingsSection({ overview, studentId, onTab }) {
  const navigate = useNavigate();
  const toast = useToast();
  const pendings = visiblePendings(overview);
  if (pendings.length === 0) return null;

  return (
    <section className="ds-card pd-pendings" aria-labelledby="pd-pendings-title">
      <h2 id="pd-pendings-title" className="ds-card__title">Pendências</h2>
      <ul className="pd-pendings__list">
        {pendings.map((p, i) => (
          <li key={`${p.kind}-${p.targetId || i}`}>
            <button
              type="button"
              className="pd-pendings__row"
              onClick={() => followPending({ pending: p, studentId, navigate, onTab, toast })}
            >
              <span className="pd-pendings__label">{pendingLabel(p)}</span>
              <Chevron />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export { PendingsSection };
