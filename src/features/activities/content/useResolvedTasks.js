// Resolves task ids against the educator's own list (GET /task/) and then, for the
// ids that are missing (library tasks, a colleague's tasks), with GET /task/:id.
// A task that answers an error becomes `null` ("Atividade indisponível").
import { useCallback, useEffect, useState } from "react";
import { getTask, listTasks } from "../../../api/tasks";
import { mapLimit } from "./contentUtils";

const PARALLEL = 6;

/**
 * Resolves `ids` to { [id]: Task | null }. `myTasks` (optional) skips the list call.
 * Throws when the list call itself fails (so the screen can offer a retry).
 */
export async function resolveTasksById(ids, myTasks) {
  const unique = Array.from(new Set((ids || []).filter(Boolean)));
  const own = myTasks || (unique.length > 0 ? await listTasks() : []);
  const byId = {};
  own.forEach((task) => {
    if (task && task.id) byId[task.id] = task;
  });
  const missing = unique.filter((id) => !byId[id]);
  await mapLimit(missing, PARALLEL, async (id) => {
    try {
      byId[id] = await getTask(id);
    } catch (err) {
      byId[id] = null;
    }
  });
  const out = {};
  unique.forEach((id) => {
    out[id] = byId[id] || null;
  });
  return out;
}

/** Hook: { byId, loading, error, reload } for a list of task ids. */
export default function useResolvedTasks(ids) {
  const key = (ids || []).join("|");
  const [state, setState] = useState({ byId: {}, loading: true, error: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const list = key ? key.split("|") : [];
    if (list.length === 0) {
      setState({ byId: {}, loading: false, error: false });
      return undefined;
    }
    setState((prev) => ({ ...prev, loading: true, error: false }));
    resolveTasksById(list)
      .then((byId) => {
        if (!cancelled) setState({ byId, loading: false, error: false });
      })
      .catch(() => {
        if (!cancelled) setState({ byId: {}, loading: false, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [key, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload };
}
