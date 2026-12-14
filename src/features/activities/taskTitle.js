// Display title of a full Task (mirrors the server rule used for TaskSummary.title).
export function taskDisplayTitle(task) {
  if (!task) return "";
  const c = task.content || {};
  if (task.type === "wordBuilder") return c.word || task.prompt || "";
  if (task.type === "colorMatch") return "Associe as cores";
  if (task.type === "memoryGame") return "Memória visual";
  if (task.type === "printable") return c.title || task.prompt || "";
  return task.prompt || "";
}
