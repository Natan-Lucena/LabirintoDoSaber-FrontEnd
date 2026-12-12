export const TASK_TYPE_LABELS_PT = {
  multipleChoice: "Múltipla escolha",
  multipleChoiceWithMedia: "Múltipla escolha com mídia",
  wordBuilder: "Forme a palavra",
  colorMatch: "Associe as cores",
  memoryGame: "Memória visual",
  printable: "Imprimível",
};

const GAME_TYPES = ["wordBuilder", "colorMatch", "memoryGame"];

export function isGameType(type) {
  return GAME_TYPES.includes(type);
}

export function isPrintable(task) {
  return !!task && (task.type === "printable" || task.format === "PRINTABLE");
}

/** "quiz" | "wordBuilder" | "colorMatch" | "memoryGame" | "printable" | "unknown" */
export function gameKindOf(task) {
  if (!task || typeof task !== "object") {
    return "unknown";
  }
  if (isPrintable(task)) {
    return "printable";
  }
  const { type } = task;
  if (type === "multipleChoice" || type === "multipleChoiceWithMedia") {
    return "quiz";
  }
  if (isGameType(type)) {
    return type;
  }
  if (!type && Array.isArray(task.alternatives) && task.alternatives.length > 0) {
    return "quiz";
  }
  return "unknown";
}

function wordLength(word) {
  return Array.from(String(word == null ? "" : word).normalize("NFC")).length;
}

/**
 * null when the task is playable by GamePlayer, otherwise "incomplete"
 * (invalid content, or a kind GamePlayer cannot play: printable/unknown).
 */
export function validateGameContent(task) {
  const kind = gameKindOf(task);
  const content = task && task.content;
  switch (kind) {
    case "quiz":
      return Array.isArray(task.alternatives) && task.alternatives.length > 0 ? null : "incomplete";
    case "wordBuilder":
      return content && content.kind === "wordBuilder" && wordLength(content.word) > 0
        ? null
        : "incomplete";
    case "colorMatch":
      return content && content.kind === "colorMatch" && Array.isArray(content.pairs) && content.pairs.length >= 2
        ? null
        : "incomplete";
    case "memoryGame":
      return content && content.kind === "memoryGame" && Array.isArray(content.cards) && content.cards.length >= 2
        ? null
        : "incomplete";
    default:
      return "incomplete";
  }
}
