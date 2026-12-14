// Pure helpers shared by every plan screen (gap-e1-3 §2.9). No UI here.
import { GOAL_STATUS_LABELS, PLAN_STATUS_LABELS, labelFrom } from "../../lib/labels";
import { formatDate, isDateOnly } from "../../lib/dates";

export const PLAN_TYPE_LABELS = { PDI: "PDI", PE: "PE" };
/** Long names, for selects and helper text. */
export const PLAN_TYPE_LONG_LABELS = { PDI: "PDI", PE: "PE da sessão" };

export const GOAL_STATUS_OPTIONS = ["NOT_STARTED", "IN_PROGRESS", "ACHIEVED", "DISCONTINUED"];

/** StatusBadge tone per plan status. */
export const PLAN_STATUS_TONES = { ACTIVE: "brand", COMPLETED: "success", CANCELLED: "neutral" };
/** StatusBadge tone per goal status. */
export const GOAL_STATUS_TONES = {
  NOT_STARTED: "neutral",
  IN_PROGRESS: "info",
  ACHIEVED: "success",
  DISCONTINUED: "warning",
};

export const MAX_GOALS = 10;
export const MAX_FOCUS = 1000;
export const MAX_REVIEW_NOTE = 2000;
export const MAX_DIFFICULTIES = 20;

export function planStatusLabel(status) {
  return labelFrom(PLAN_STATUS_LABELS, status, status);
}

export function goalStatusLabel(status) {
  return labelFrom(GOAL_STATUS_LABELS, status, status);
}

/** "Vigência: 01/03/2026 a 01/09/2026" -> just the range part. */
export function formatValidity(plan) {
  if (!plan) return "";
  if (plan.startDate && plan.endDate && plan.startDate === plan.endDate) return formatDate(plan.startDate);
  return [formatDate(plan.startDate), formatDate(plan.endDate)].filter(Boolean).join(" a ");
}

/** Clamp the server percent to 0–100 for bars (the value itself always comes from the server). */
export function progressPercent(plan) {
  const p = Number(plan && plan.progress && plan.progress.percent);
  if (!Number.isFinite(p)) return 0;
  return Math.max(0, Math.min(100, Math.round(p)));
}

/** Goal description by id inside a plan (for suggestion labels). */
function goalText(plan, goalId) {
  const g = plan && Array.isArray(plan.goals) ? plan.goals.find((x) => x.id === goalId) : null;
  return g ? `"${g.description}"` : "a meta";
}

/**
 * Proposed-change label (gap-e1-3 §2.9 "Suggestions"):
 * UPDATE_GOAL_STATUS "Mudar {meta} para {status}", ADD_GOAL "Nova meta: {description}",
 * REWRITE_GOAL "Reescrever {meta} como: {description}", SCHEDULE_REVIEW "Agendar revisão para {dd/mm/aaaa}".
 * `plan` is optional (goal names are only known when the plan is loaded).
 */
export function suggestionChangeLabel(suggestion, plan) {
  if (!suggestion) return "";
  const change = suggestion.proposedChange || {};
  switch (suggestion.kind) {
    case "UPDATE_GOAL_STATUS":
      return `Mudar ${goalText(plan, suggestion.goalId)} para ${goalStatusLabel(change.status).toLowerCase()}`;
    case "ADD_GOAL":
      return `Nova meta: ${change.description || ""}`.trim();
    case "REWRITE_GOAL":
      return `Reescrever ${goalText(plan, suggestion.goalId)} como: ${change.description || ""}`.trim();
    case "SCHEDULE_REVIEW":
      return `Agendar revisão para ${formatDate(change.nextReviewDate)}`;
    default:
      return "";
  }
}

/** "1 sugestão da IA para revisar" / "N sugestões da IA para revisar". */
export function suggestionsCountLabel(n) {
  return n === 1 ? "1 sugestão da IA para revisar" : `${n} sugestões da IA para revisar`;
}

/** Text for "Compartilhar": title, objective, "Metas:", numbered goals (gap-e1-3 §2.9 Draft). */
export function planShareText({ title, generalObjective, goals }) {
  const lines = [String(title || "").trim(), "", String(generalObjective || "").trim(), "", "Metas:"];
  (goals || []).forEach((g, i) => {
    const desc = String(g.description || "").trim();
    if (!desc) return;
    lines.push(`${i + 1}. ${desc}`);
    const crit = String(g.successCriterion || "").trim();
    if (crit) lines.push(`   Critério: ${crit}`);
  });
  return lines.join("\n").trim();
}

/** Date-only validity check. */
export function isValidDateOnly(v) {
  if (!isDateOnly(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** start <= date <= end (all "YYYY-MM-DD"; string compare is safe for this format). */
export function isWithin(date, start, end) {
  return isValidDateOnly(date) && (!start || date >= start) && (!end || date <= end);
}

/** Copy for every plan write error (gap-e1-3 §2.9 Detail error map). Use with messageFor(err, PLAN_WRITE_ERRORS). */
export const PLAN_WRITE_ERRORS = {
  PLAN_NOT_EDITABLE: "Este plano já foi encerrado.",
  GOAL_ACHIEVED_CANNOT_BE_REMOVED: "Uma meta atingida não pode ser removida.",
  DUPLICATE_GOAL_ID: "Há uma meta duplicada. Reabra a edição e tente novamente.",
  GOAL_NOT_FOUND: "Uma meta não foi encontrada. Atualize o plano.",
  INVALID_DATES: "A próxima revisão deve ficar dentro da vigência do plano.",
  PLAN_WITHOUT_GOALS: "Inclua pelo menos uma meta.",
  TOO_MANY_GOALS: "O plano aceita no máximo 10 metas.",
  STUDENT_ARCHIVED: "Este paciente está arquivado. Reative-o para criar novos registros.",
  403: "Sem acesso a este plano",
  default: "Não foi possível salvar. Tente novamente.",
};

/** Suggestion accept/dismiss copy. */
export const SUGGESTION_ERRORS = {
  SUGGESTION_NOT_APPLICABLE: "Esta sugestão não se aplica mais",
  SUGGESTION_ALREADY_RESOLVED: "Esta sugestão já foi resolvida",
  PLAN_NOT_EDITABLE: "Este plano já foi encerrado.",
  default: "Não foi possível concluir. Tente novamente.",
};

/** Plan routes (ROUTES_AND_SEAMS §2.2). */
export const planRoutes = {
  hub: (type) => (type ? `/planos?type=${type}` : "/planos"),
  detail: (id) => `/planos/${encodeURIComponent(id)}`,
  suggestions: () => "/planos/sugestoes",
  newPlan: ({ studentId, type, sessionDate, appointmentId } = {}) => {
    const q = new URLSearchParams();
    if (studentId) q.set("studentId", studentId);
    if (type) q.set("type", type);
    if (sessionDate) q.set("sessionDate", sessionDate);
    if (appointmentId) q.set("appointmentId", appointmentId);
    const s = q.toString();
    return s ? `/planos/novo?${s}` : "/planos/novo";
  },
};
