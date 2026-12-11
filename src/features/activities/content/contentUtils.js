// Shared helpers for the notebook / group pages (F4 executor C).
import { CATEGORY_LABELS, TASK_TYPE_LABELS, isLibraryTask } from "../taskUtils";

export const UNAVAILABLE_TASK_LABEL = "Atividade indisponível";

/** Title shown for a task row: prompt (multiple choice), or the summary title of the new types. */
export function taskTitle(task) {
  if (!task) return UNAVAILABLE_TASK_LABEL;
  return task.prompt || task.title || "Atividade sem título";
}

/** "Múltipla escolha · Leitura" (+ "· Biblioteca" for ready-made activities). */
export function taskRowMeta(task) {
  if (!task) return "";
  const parts = [
    TASK_TYPE_LABELS[task.type] || task.type,
    CATEGORY_LABELS[task.category] || task.category,
  ].filter(Boolean);
  if (isLibraryTask(task)) parts.push("Biblioteca");
  return parts.join(" · ");
}

/** Runs `worker` over `items` with at most `limit` in flight; keeps order of results. */
export async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}
