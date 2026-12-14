import React from "react";
import StatusBadge from "../../components/ui/StatusBadge";
import { formatDate } from "../../lib/dates";

export const RESPONDENT_LABELS = {
  PROFESSIONAL: "Profissional",
  GUARDIAN: "Responsável",
  TEACHER: "Professor(a)",
};

export const DEFAULT_DISCLAIMER = "O resultado não substitui avaliação clínica completa.";

const numberFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2, minimumFractionDigits: 0 });

/** Formats a server-provided number (up to 2 decimals, pt-BR). Never computes anything. */
export function formatNumber(n) {
  return typeof n === "number" && Number.isFinite(n) ? numberFmt.format(n) : "–";
}

export function respondentLabel(r) {
  return RESPONDENT_LABELS[r] || "";
}

export function ageRangeLabel(range) {
  if (!range || typeof range.min !== "number" || typeof range.max !== "number") return "";
  return `${range.min}–${range.max} anos`;
}

export function toneForSeverity(severity) {
  if (severity === "LOW") return "brand";
  if (severity === "MODERATE") return "warning";
  if (severity === "HIGH") return "danger";
  return "neutral";
}

/** Band label text as shown to the user ("(parcial)" suffix when the score is partial). */
export function bandText(band, partial) {
  if (!band || !band.label) return "";
  return partial ? `${band.label} (parcial)` : band.label;
}

export function BandBadge({ band, partial, className = "" }) {
  if (!band || !band.label) return null;
  return (
    <StatusBadge tone={toneForSeverity(band.severity)} className={className}>
      {bandText(band, partial)}
    </StatusBadge>
  );
}

export function isDraft(app) {
  return !!app && app.status === "DRAFT";
}

/** completedAt, or updatedAt for drafts. DD/MM/AAAA in São Paulo. */
export function applicationDate(app) {
  if (!app) return "";
  return formatDate(isDraft(app) ? app.updatedAt : app.completedAt || app.updatedAt);
}

export function applyPath(app) {
  return `/avaliacoes/aplicar/${encodeURIComponent(app.templateId)}?studentId=${encodeURIComponent(
    app.studentId
  )}&applicationId=${encodeURIComponent(app.id)}`;
}

export function resultPath(app) {
  return `/avaliacoes/resultado/${encodeURIComponent(app.id)}`;
}

export function normalizeText(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}
