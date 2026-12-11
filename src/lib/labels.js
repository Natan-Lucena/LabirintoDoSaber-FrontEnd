// Label maps used by more than one front. Domain-specific maps (report types,
// criterion results, notification kinds…) stay in their owner's feature folder.

export const CATEGORY_LABELS = {
  reading: "Leitura",
  writing: "Escrita",
  vocabulary: "Vocabulário",
  comprehension: "Compreensão",
};

export const TASK_TYPE_LABELS = {
  multipleChoice: "Múltipla escolha",
  multipleChoiceWithMedia: "Múltipla escolha com mídia",
  wordBuilder: "Forme a palavra",
  colorMatch: "Associe as cores",
  memoryGame: "Memória visual",
  printable: "Imprimível",
};

export const GOAL_STATUS_LABELS = {
  NOT_STARTED: "Não iniciada",
  IN_PROGRESS: "Em andamento",
  ACHIEVED: "Atingida",
  DISCONTINUED: "Descontinuada",
};

export const PLAN_STATUS_LABELS = {
  ACTIVE: "Ativo",
  COMPLETED: "Concluído",
  CANCELLED: "Cancelado",
};

export const APPOINTMENT_STATUS_LABELS = {
  PENDING: "Pendente",
  COMPLETED: "Concluído",
  CANCELLED: "Cancelado",
};

/** StatusBadge tone per appointment status. */
export const APPOINTMENT_STATUS_TONES = {
  PENDING: "brand",
  COMPLETED: "success",
  CANCELLED: "neutral",
};

export function labelFrom(map, key, fallback = "") {
  return (map && map[key]) || fallback || key || "";
}
