import { diffDaysDateOnly, formatDate, formatDateTime } from "../../lib/dates";
import { CATEGORY_LABELS, GOAL_STATUS_LABELS, labelFrom } from "../../lib/labels";

export const REPORT_TYPE_LABELS = {
  PROGRESS: "Progresso",
  ASSESSMENT: "Avaliação",
  PDI_PROGRESS: "Evolução do PDI",
};

export const REPORT_AUDIENCE_LABELS = {
  FAMILY: "Família",
  SCHOOL: "Escola",
  PROFESSIONAL: "Profissional",
};

export const typeLabel = (t) => labelFrom(REPORT_TYPE_LABELS, t, "Relatório");
export const audienceLabel = (a) => labelFrom(REPORT_AUDIENCE_LABELS, a, "");

/** Defaults of a type+audience combination (sensitive sections are dropped for FAMILY/SCHOOL). */
export function defaultSectionsFor(options, type, audience) {
  if (!options) return [];
  const t = (options.types || []).find((x) => x.type === type);
  if (!t) return [];
  const restricted = audience === "FAMILY" || audience === "SCHOOL";
  const sensitive = new Set((options.sections || []).filter((s) => s.sensitive).map((s) => s.section));
  return (t.defaultSections || []).filter((s) => !(restricted && sensitive.has(s)));
}

/** Returns an error message or null. */
export function validatePeriod(from, to, maxPeriodDays) {
  if (!from || !to) return "Escolha as datas do período.";
  const span = diffDaysDateOnly(from, to);
  if (Number.isNaN(span) || span < 0) return "A data inicial deve ser anterior à final.";
  if (span > maxPeriodDays) return `O período pode ter no máximo ${maxPeriodDays} dias.`;
  return null;
}

export function joinAnd(items) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

export function lastShareText(lastShare) {
  if (!lastShare) return "Nunca enviado";
  const d = formatDate(lastShare.at);
  return lastShare.channel === "PRINT" ? `Impresso em ${d}` : `Enviado em ${d}`;
}

/** Plain-text version of the document (used by "Enviar" / "Reenviar"). */
export function reportToText(report) {
  const c = report.content || {};
  const out = [];
  out.push(c.title || "Relatório");
  out.push(`${report.studentName} · ${formatDate(report.period.from)} a ${formatDate(report.period.to)}`);
  if (c.professional) {
    out.push([c.professional.name, c.professional.profession].filter(Boolean).join(" · "));
  }
  if (c.patient) {
    out.push("", "Dados do paciente", `${c.patient.displayName} · ${c.patient.ageYears} anos`);
  }
  const m = c.sessionMetrics;
  if (m) {
    out.push("", "Desempenho nas sessões");
    out.push(`${m.sessions} sessões · ${m.answered} respostas · acerto geral ${Math.round(m.accuracy * 100)}%`);
    (m.byCategory || []).forEach((k) =>
      out.push(`${labelFrom(CATEGORY_LABELS, k.category, k.category)}: ${Math.round(k.accuracy * 100)}%`)
    );
  }
  if (c.evolutions) {
    out.push("", "Evolução das sessões");
    if (!c.evolutions.length) out.push("Sem evoluções no período.");
    c.evolutions.forEach((e) => {
      out.push(
        `${formatDate(e.sessionDate)}${e.planTitle ? ` · ${e.planTitle}` : ""} · ${e.achieved} de ${e.total} metas`
      );
      if (e.record) out.push(e.record);
    });
  }
  if (c.planProgress) {
    out.push("", "Progresso dos planos");
    if (!c.planProgress.length) out.push("Sem planos no período.");
    c.planProgress.forEach((p) => {
      out.push(`${p.title} (${p.type}) · ${p.percent}%`);
      (p.goals || []).forEach((g) =>
        out.push(`• ${g.description} · ${labelFrom(GOAL_STATUS_LABELS, g.status, g.status)}`)
      );
    });
  }
  if (c.assessments) {
    out.push("", "Avaliações");
    if (!c.assessments.length) out.push("Sem avaliações no período.");
    c.assessments.forEach((a) => {
      out.push(`${a.templateName} · ${formatDate(a.completedAt)}`);
      out.push(`${a.value} de ${a.max}${a.band ? ` · ${a.band}` : ""}`);
    });
  }
  if (c.anamnesisSummary) out.push("", "Resumo da anamnese", c.anamnesisSummary);
  if (c.synthesis) out.push("", "Síntese", c.synthesis);
  if (c.generatedAt) out.push("", `Gerado em ${formatDateTime(c.generatedAt)} · Labirinto do Saber`);
  return out.join("\n");
}
