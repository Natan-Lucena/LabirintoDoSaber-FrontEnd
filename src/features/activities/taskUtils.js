// F4 shared helpers for activities (pure, no React). gap-e5 §8.1–8.8.
// Sources: M:src/api/endpoints/task-catalog.ts (taskFormat/taskSource/isMultipleChoice),
// M:src/features/activities/components/CatalogTaskCard.tsx (tone, icon, metadata),
// M:src/features/activities/engine/color-match/colorNames.ts (palette).
import { CATEGORY_LABELS, TASK_TYPE_LABELS } from "../../lib/labels";

export { CATEGORY_LABELS, TASK_TYPE_LABELS };

export const CATEGORY_OPTIONS = [
  { value: "reading", label: "Leitura" },
  { value: "writing", label: "Escrita" },
  { value: "vocabulary", label: "Vocabulário" },
  { value: "comprehension", label: "Compreensão" },
];

export const FORMAT_LABELS = { INTERACTIVE: "Interativa", PRINTABLE: "Imprimível" };

export const NEW_ACTIVITY_TYPES = ["wordBuilder", "colorMatch", "memoryGame", "printable"];
export const PLAYABLE_GAME_TYPES = ["wordBuilder", "colorMatch", "memoryGame"];

/** `printable` → PRINTABLE, everything else INTERACTIVE, when the field is absent. */
export function taskFormat(task) {
  if (!task) return "INTERACTIVE";
  return task.format || (task.type === "printable" ? "PRINTABLE" : "INTERACTIVE");
}

/** Absent = the educator's own activity. */
export function taskSource(task) {
  return (task && task.source) || "EDUCATOR";
}

export function isLibraryTask(task) {
  return taskSource(task) === "LIBRARY";
}

export function isPrintableTask(task) {
  return taskFormat(task) === "PRINTABLE" || (task && task.type === "printable");
}

export function isMultipleChoiceType(type) {
  return type === "multipleChoice" || type === "multipleChoiceWithMedia";
}

/** Types the game player / quiz can run ("Jogar"). Unknown types and printables are not playable. */
export function isPlayableTask(task) {
  if (!task) return false;
  return isMultipleChoiceType(task.type) || PLAYABLE_GAME_TYPES.includes(task.type);
}

/** Pickers that build notebooks / groups / sessions must never offer printables (400 PRINTABLE_NOT_PLAYABLE). */
export function excludePrintables(tasks) {
  return (Array.isArray(tasks) ? tasks : []).filter((t) => !isPrintableTask(t));
}

/**
 * May the current educator edit/delete this task? Library → never.
 * Owned tasks carry `educatorId`; when it is present it must be mine. Legacy
 * ownerless tasks are left to the backend (403 UNAUTHORIZED is still handled).
 */
export function canEditTask(task, meId) {
  if (!task || isLibraryTask(task)) return false;
  if (task.educatorId && meId && task.educatorId !== meId) return false;
  return true;
}

/** Owner of a notebook entry ({ notebook, taskGroups } or a bare notebook). Mobile reads `notebook.educator`. */
export function notebookOwnerId(entryOrNotebook) {
  const nb = entryOrNotebook && entryOrNotebook.notebook ? entryOrNotebook.notebook : entryOrNotebook;
  if (!nb) return null;
  return nb.educator || nb.educatorId || null;
}

export function isNotebookOwner(entryOrNotebook, meId) {
  const owner = notebookOwnerId(entryOrNotebook);
  return !!owner && !!meId && owner === meId;
}

export function isGroupOwner(group, meId) {
  return !!group && !!meId && group.educatorId === meId;
}

/** "{habilidade} · {Interativa|Imprimível}" (TaskSummary.skills = [{ code, label }]). */
export function taskMetadata(item) {
  const format = taskFormat(item) === "PRINTABLE" ? "Imprimível" : "Interativa";
  const first = item && Array.isArray(item.skills) && item.skills[0];
  const skill = first && typeof first === "object" ? first.label : null;
  return skill ? `${skill} · ${format}` : format;
}

/** Icon family for a card: "print" (printable), "book" (quiz), "play" (games). */
export function taskIconKind(item) {
  if (taskFormat(item) === "PRINTABLE") return "print";
  return isMultipleChoiceType(item && item.type) ? "book" : "play";
}

/** First word of a student name ("Ana Souza" → "Ana"). */
export function firstNameOf(name) {
  return String(name || "").trim().split(/\s+/)[0] || "";
}

// ---------------------------------------------------------------- tones

export const TONE_OPTIONS = [
  { value: "mint", label: "Menta" },
  { value: "peach", label: "Pêssego" },
  { value: "lavender", label: "Lavanda" },
  { value: "yellow", label: "Amarelo" },
];

/**
 * Thumbnail tone → background / icon colour. There are no pastel tokens in
 * tokens.css; mint maps to brand tokens, the others use the mobile palette values
 * (M:src/theme/palette.js peach/lavender/yellow + their text-safe "strong" inks).
 * Reported to the orchestrator as a token gap. Use as inline style:
 *   style={{ background: toneStyle(t).background, color: toneStyle(t).icon }}
 */
const TONE_STYLE = {
  mint: { background: "var(--color-brand-100)", icon: "var(--color-brand-900)" },
  peach: { background: "#fff1e7", icon: "#b25a22" },
  lavender: { background: "#f1ecff", icon: "#705aa9" },
  yellow: { background: "#fff7d8", icon: "#985c10" },
};

export function toneStyle(tone) {
  return TONE_STYLE[tone] || TONE_STYLE.mint;
}

// ---------------------------------------------------------------- colour palette (colorMatch)

/** Fixed palette, shared by the colour game and the editor (no free hex). */
export const COLOR_PALETTE = [
  { name: "vermelho", hex: "#DC2626" },
  { name: "laranja", hex: "#F97316" },
  { name: "amarelo", hex: "#FACC15" },
  { name: "verde", hex: "#16A34A" },
  { name: "azul", hex: "#2563EB" },
  { name: "roxo", hex: "#9333EA" },
  { name: "rosa", hex: "#EC4899" },
  { name: "marrom", hex: "#92400E" },
  { name: "preto", hex: "#000000" },
  { name: "branco", hex: "#FFFFFF" },
  { name: "cinza", hex: "#808080" },
];

function toRgb(hex) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ""));
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

/** Portuguese name of the nearest palette colour (RGB distance); fallback "cinza". */
export function colorName(hex) {
  const rgb = toRgb(hex);
  if (!rgb) return "cinza";
  let best = "cinza";
  let bestDistance = Infinity;
  COLOR_PALETTE.forEach((entry) => {
    const ref = toRgb(entry.hex);
    const d = (rgb[0] - ref[0]) ** 2 + (rgb[1] - ref[1]) ** 2 + (rgb[2] - ref[2]) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = entry.name;
    }
  });
  return best;
}

// ---------------------------------------------------------------- error copy

/**
 * Screen fallbacks for messageFor() — codes that are not in the shared table
 * (src/api/errors.js) or need content-specific copy. Spread per screen:
 *   messageFor(err, { ...CONTENT_ERROR_FALLBACKS, default: "Não foi possível salvar." })
 */
export const CONTENT_ERROR_FALLBACKS = {
  NOT_NOTEBOOK_OWNER: "Só quem criou este caderno pode alterá-lo.",
  NOT_GROUP_OWNER: "Só quem criou este grupo pode alterá-lo.",
  TASK_NOTEBOOK_NOT_FOUND: "Caderno não encontrado.",
  TASK_GROUP_NOT_FOUND: "Grupo não encontrado.",
  TASK_NOT_FOUND: "Atividade não encontrada.",
  EDUCATOR_NOT_FOUND: "Não foi possível identificar sua conta. Entre novamente.",
  PRINTABLE_NOT_PLAYABLE: "Atividades imprimíveis não entram em cadernos, grupos ou sessões.",
};
