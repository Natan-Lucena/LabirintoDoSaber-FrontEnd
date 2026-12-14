// Recurring appointments helpers (gap-e5 §7.4–7.5; M:src/features/agenda/series/preview.ts,
// SkippedNotice.tsx, detail/AppointmentDetailScreen.tsx). Pure functions, São Paulo calendar.
import {
  addDaysDateOnly,
  combineDateTimeISO,
  formatDateShort,
  formatTime,
  weekdayShortName,
} from "../../lib/dates";

export const MIN_OCCURRENCES = 2;
export const MAX_WEEKLY_OCCURRENCES = 26;
export const MAX_BIWEEKLY_OCCURRENCES = 13;
export const DEFAULT_OCCURRENCES = "8";

export const REPEAT_OPTIONS = [
  { key: "NONE", label: "Não repete" },
  { key: "WEEKLY", label: "Semanal" },
  { key: "BIWEEKLY", label: "Quinzenal" },
];

export const FREQUENCY_LABEL = { WEEKLY: "Semanal", BIWEEKLY: "Quinzenal" };

export const DATE_LOCKED_HINT = "Para mudar o dia, cancele os seguintes e crie uma série nova.";

export function maxOccurrences(frequency) {
  return frequency === "BIWEEKLY" ? MAX_BIWEEKLY_OCCURRENCES : MAX_WEEKLY_OCCURRENCES;
}

/** "Escolha de 2 a 26 atendimentos." / "Escolha de 2 a 13 atendimentos." or undefined. */
export function occurrencesError(frequency, occurrences) {
  if (!frequency || frequency === "NONE") return undefined;
  const n = Number(occurrences);
  const max = maxOccurrences(frequency);
  return Number.isInteger(n) && String(occurrences).trim() !== "" && n >= MIN_OCCURRENCES && n <= max
    ? undefined
    : `Escolha de ${MIN_OCCURRENCES} a ${max} atendimentos.`;
}

/**
 * ISO UTC instants of every occurrence: same São Paulo wall-clock time, +7 or +14 calendar days.
 * dateOnly "YYYY-MM-DD", time "HH:mm".
 */
export function seriesDates(dateOnly, time, frequency, occurrences) {
  const step = frequency === "BIWEEKLY" ? 14 : 7;
  const n = Number(occurrences);
  if (!dateOnly || !time || !Number.isInteger(n) || n < 1) return [];
  return Array.from({ length: n }, (_, i) =>
    combineDateTimeISO(addDaysDateOnly(dateOnly, i * step), time)
  ).filter(Boolean);
}

/**
 * "8 atendimentos, toda terça às 14:00, até 12/02"
 * Weekday without "-feira"; "todo" for sábado/domingo; biweekly "a cada 2 semanas, terça".
 * Returns "" when inputs are incomplete or invalid.
 */
export function previewText(dateOnly, time, frequency, occurrences) {
  if (occurrencesError(frequency, occurrences)) return "";
  const dates = seriesDates(dateOnly, time, frequency, occurrences);
  if (dates.length === 0) return "";
  const weekday = weekdayShortName(dates[0]);
  const every =
    frequency === "BIWEEKLY"
      ? `a cada 2 semanas, ${weekday}`
      : `${weekday === "sábado" || weekday === "domingo" ? "todo" : "toda"} ${weekday}`;
  return `${dates.length} atendimentos, ${every} às ${formatTime(dates[0])}, até ${formatDateShort(
    dates[dates.length - 1]
  )}`;
}

/** Occurrences sorted by scheduledAt. */
export function orderedOccurrences(series) {
  return [...((series && series.appointments) || [])].sort(
    (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
  );
}

/**
 * Value of the "Repetição" row: "Semanal · 3 de 8", "Semanal · série encerrada", "carregando…".
 * null when the appointment has no seriesId or the series could not be loaded (404 => normal appointment).
 */
export function repetitionLabel({ appointment, series, loading }) {
  if (!appointment || !appointment.seriesId) return null;
  if (loading) return "carregando…";
  if (!series) return null;
  const freq = FREQUENCY_LABEL[series.frequency] || "";
  if (series.endedAt) return `${freq} · série encerrada`;
  const list = orderedOccurrences(series);
  const position = list.findIndex((a) => a.id === appointment.id) + 1;
  return position > 0 ? `${freq} · ${position} de ${list.length}` : freq;
}

/** k = PENDING occurrences at or after this one (client-side, as mobile does). */
export function pendingFromHere(series, appointment) {
  if (!series || !appointment) return 0;
  const t = new Date(appointment.scheduledAt).getTime();
  return orderedOccurrences(series).filter(
    (a) => a.status === "PENDING" && new Date(a.scheduledAt).getTime() >= t
  ).length;
}

/** Second text of the "cancel this and the following" question. */
export function cancelFollowingNote(k, scheduledAt) {
  const d = formatDateShort(scheduledAt);
  return k === 1
    ? `O atendimento pendente de ${d} será cancelado e a série termina.`
    : `Os ${k} atendimentos pendentes a partir de ${d} serão cancelados e a série termina.`;
}

/** The scope question is offered only for a PENDING occurrence of a loaded, active series. */
export function isSeriesActive(appointment, series) {
  return (
    !!appointment &&
    appointment.status === "PENDING" &&
    !!appointment.seriesId &&
    !!series &&
    !series.endedAt
  );
}

/**
 * Texts of the skipped-conflicts notice.
 * doneLabel: "agendados" (create) | "alterados" (edit "este e os seguintes").
 * -> { title: "5 agendados", description: "2 não foram criados porque o horário já estava ocupado:" }
 */
export function skippedNoticeText(doneCount, doneLabel, skippedCount) {
  const edited = doneLabel === "alterados";
  const doneText = doneCount === 1 ? doneLabel.slice(0, -1) : doneLabel;
  const skippedText =
    skippedCount === 1
      ? `não foi ${edited ? "alterado" : "criado"}`
      : `não foram ${edited ? "alterados" : "criados"}`;
  return {
    title: `${doneCount} ${doneText}`,
    description: `${skippedCount} ${skippedText} porque o horário já estava ocupado:`,
  };
}

/** "12/02 (terça) às 14:00" */
export function skippedItemLabel(scheduledAt) {
  return `${formatDateShort(scheduledAt)} (${weekdayShortName(scheduledAt)}) às ${formatTime(
    scheduledAt
  )}`;
}
