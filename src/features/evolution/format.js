// Shared display helpers for the evolution screens (gap-e4 §B, gap-e5 §8.5).
// Port of M:src/features/evolution/records/format.ts and SessionActivitiesBlock.tsx.
import { TASK_TYPE_LABELS, GOAL_STATUS_LABELS } from "../../lib/labels";
import { formatDate } from "../../lib/dates";
import { CRITERION_RESULT_LABELS } from "./schema";

export { CRITERION_RESULT_LABELS, GOAL_STATUS_LABELS };

/** "YYYY-MM-DD" -> "DD/MM/AAAA" without any time-zone shift (sessionDate is a calendar date). */
export function formatSessionDate(day) {
  return formatDate(day);
}

/** "2 de 3 critérios atingidos"; "1 de 1 critério atingido"; 0 -> "Sem critérios (só registro descritivo)". */
export function criteriaSummary(achieved, total) {
  if (!total) return "Sem critérios (só registro descritivo)";
  return `${achieved} de ${total} ${total === 1 ? "critério atingido" : "critérios atingidos"}`;
}

export function achievedCount(criteria) {
  return (criteria || []).filter((c) => c.result === "ACHIEVED").length;
}

/** Evolution / plan title: "{planType} · {planTitle}", just planTitle, or "Sessão sem plano". */
export function evolutionPlanTitle(planType, planTitle) {
  if (!planTitle) return "Sessão sem plano";
  return planType ? `${planType} · ${planTitle}` : planTitle;
}

function plural(n, singular, pluralForm) {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

export function taskTypeLabel(taskType) {
  return TASK_TYPE_LABELS[taskType] || "Atividade";
}

/** "Forme a palavra · Concluída · 3 tentativas · 1 erro" (gap-e5 §8.5). */
export function activityResultLine(result) {
  return [
    taskTypeLabel(result.taskType),
    result.completed ? "Concluída" : "Não concluída",
    plural(Number(result.attempts) || 0, "tentativa", "tentativas"),
    plural(Number(result.errors) || 0, "erro", "erros"),
  ].join(" · ");
}

/** Detail: "{s} de {a} tentativas" / "{a} tentativas" / null. */
export function criterionCountsLine(criterion) {
  const a = criterion.attempts;
  const s = criterion.successes;
  if (typeof a !== "number") return null;
  if (typeof s === "number") return `${s} de ${a} ${a === 1 ? "tentativa" : "tentativas"}`;
  return `${a} ${a === 1 ? "tentativa" : "tentativas"}`;
}

/** Plan card description: "{durationMinutes} min · {N} critérios mensuráveis". */
export function planCardDescription(durationMinutes, criteriaCount) {
  const crit = `${criteriaCount} ${criteriaCount === 1 ? "critério mensurável" : "critérios mensuráveis"}`;
  return typeof durationMinutes === "number" ? `${durationMinutes} min · ${crit}` : crit;
}
