// Read-only list of the games played in the session (evolution context, Delivery 5).
import React from "react";
import { activityResultLine, taskTypeLabel } from "./format";

export default function SessionActivitiesBlock({ results }) {
  if (!Array.isArray(results) || results.length === 0) return null;
  return (
    <section className="ds-card evf-card" aria-labelledby="evf-activities-title">
      <h2 className="ds-section-title evf-card__title" id="evf-activities-title">
        Atividades da sessão
      </h2>
      <ul className="evf-activities">
        {results.map((r, i) => (
          <li className="evf-activity" key={`${r.taskId || "t"}-${i}`}>
            <span className="evf-activity__title">{r.title || taskTypeLabel(r.taskType)}</span>
            <span className="evf-activity__line">{activityResultLine(r)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
