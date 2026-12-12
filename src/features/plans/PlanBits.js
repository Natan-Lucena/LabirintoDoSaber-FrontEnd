// Small presentational pieces shared by the plan screens, the patient tab and Home.
import React from "react";
import { Link } from "react-router-dom";
import StatusBadge from "../../components/ui/StatusBadge";
import { formatDate } from "../../lib/dates";
import {
  PLAN_STATUS_TONES,
  planRoutes,
  planStatusLabel,
  progressPercent,
} from "./planUtils";
import "./plans.css";

/** Progress bar; the percent always comes from the server (`progress.percent`). */
export function PlanProgress({ plan, compact = false, label = "Progresso do plano" }) {
  const pct = progressPercent(plan);
  const p = (plan && plan.progress) || {};
  return (
    <div className={`plans-progress${compact ? " plans-progress--compact" : ""}`}>
      <div
        className="plans-progress__track"
        role="progressbar"
        aria-label={`${label}: ${pct}%`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <span className="plans-progress__fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="plans-progress__value">{pct}%</span>
      {!compact && Number.isFinite(p.totalGoals) && (
        <span className="plans-progress__meta">
          {p.achievedGoals ?? 0} de {p.totalGoals} {p.totalGoals === 1 ? "meta atingida" : "metas atingidas"}
        </span>
      )}
    </div>
  );
}

export function PlanTypeBadge({ type }) {
  return <span className="plans-type-badge">{type === "PE" ? "PE" : "PDI"}</span>;
}

export function PlanStatusBadge({ status }) {
  return <StatusBadge tone={PLAN_STATUS_TONES[status] || "neutral"}>{planStatusLabel(status)}</StatusBadge>;
}

/**
 * List row for a PlanSummary (hub, patient tab). Whole row is a link to the detail.
 * showPatient=false hides the patient name (patient tab).
 */
export function PlanListItem({ plan, showPatient = true }) {
  const active = plan.status === "ACTIVE";
  return (
    <li className="plans-item">
      <Link className="plans-item__link" to={planRoutes.detail(plan.id)}>
        <span className="plans-item__top">
          <PlanTypeBadge type={plan.type} />
          {showPatient && <span className="plans-item__patient">{plan.studentName || "Paciente"}</span>}
          {!active && <PlanStatusBadge status={plan.status} />}
        </span>
        <span className="plans-item__title">{plan.title}</span>
        {active && <PlanProgress plan={plan} compact />}
        <span className="plans-item__meta">
          {active && plan.nextReviewDate
            ? `Próxima revisão: ${formatDate(plan.nextReviewDate)}`
            : !active && plan.closedAt
            ? `Encerrado em ${formatDate(plan.closedAt)}`
            : `Vigência: ${formatDate(plan.startDate)}${plan.endDate && plan.endDate !== plan.startDate ? ` a ${formatDate(plan.endDate)}` : ""}`}
          {plan.authorName ? ` · por ${plan.authorName}` : ""}
        </span>
      </Link>
    </li>
  );
}

export { PlanListItem as default };
