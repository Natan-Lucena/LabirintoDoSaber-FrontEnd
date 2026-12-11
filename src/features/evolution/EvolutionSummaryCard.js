// Card for one SessionEvolutionSummary (hub, prontuario, patient tab). The whole card is ONE link
// to the evolution detail. Props: { summary, showStudent?, compact? }.
import React from "react";
import { Link } from "react-router-dom";
import { formatSessionDate, criteriaSummary } from "./format";
import "./evolution-read.css";

export default function EvolutionSummaryCard({ summary, showStudent = false, compact = false }) {
  const date = formatSessionDate(summary.sessionDate);
  const first = showStudent ? `${summary.studentName} · ${date}` : date;
  const label = showStudent
    ? `Evolução de ${summary.studentName} em ${date}`
    : `Evolução de ${date}`;
  return (
    <Link
      to={`/evolucao/${summary.id}`}
      className={`ds-card ds-card--interactive evr-card${compact ? " evr-card--compact" : ""}`}
      aria-label={label}
    >
      <span className="evr-card__date">{first}</span>
      {summary.planTitle && <span className="evr-card__plan">{summary.planTitle}</span>}
      <span className="evr-card__summary">
        {criteriaSummary(summary.achievedCount, summary.criteriaCount)}
      </span>
      {summary.authorName && <span className="evr-card__author">por {summary.authorName}</span>}
      {summary.excerpt && <p className="evr-card__excerpt">{summary.excerpt}</p>}
    </Link>
  );
}

export { EvolutionSummaryCard };
