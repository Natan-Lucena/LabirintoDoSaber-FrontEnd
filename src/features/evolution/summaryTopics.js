// Pure helper: splits the AI anamnese summary ("- Tópico: ...- Outro: ...") into topics.
export function splitSummaryTopics(text) {
  if (!text || typeof text !== "string") return [];
  return text
    .split(/(?:^|\n|(?<=[.!?;]))\s*-\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
