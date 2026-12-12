import React from "react";

import { skippedItemLabel, skippedNoticeText } from "./series";
import "./agenda-form.css";

export default function SkippedNotice({
  doneCount,
  doneLabel,
  skipped,
  ownAppointmentIds,
  onOpen,
  onDone,
}) {
  const list = skipped || [];
  const { title, description } = skippedNoticeText(doneCount, doneLabel, list.length);

  return (
    <div className="agf-skipped">
      <h3 className="agf-skipped__title">{title}</h3>
      <p className="agf-skipped__desc">{description}</p>
      <ul className="agf-skipped__list">
        {list.map((item, index) => {
          const label = skippedItemLabel(item.scheduledAt);
          const canOpen =
            ownAppointmentIds && ownAppointmentIds.has(item.conflictingAppointmentId);
          return (
            <li key={`${item.scheduledAt}-${index}`} className="agf-skipped__row">
              <span className="agf-skipped__label">{label}</span>
              {canOpen ? (
                <button
                  type="button"
                  className="ds-btn ds-btn--ghost"
                  aria-label={`Ver atendimento de ${label}`}
                  onClick={() => onOpen(item.conflictingAppointmentId)}
                >
                  Ver atendimento
                </button>
              ) : (
                <span className="agf-skipped__busy">Horário ocupado</span>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" className="ds-btn ds-btn--primary ds-btn--block" onClick={onDone}>
        Concluir
      </button>
    </div>
  );
}
