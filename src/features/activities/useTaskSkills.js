// GET /task/skills, cached for the page session (skills rarely change). Never hard-code the codes.
//   const { skills, loading, error, reload, labelFor } = useTaskSkills();
import { useCallback, useEffect, useState } from "react";
import { listTaskSkills } from "../../api/tasks";

let cache = null; // TaskSkill[] once loaded successfully

export default function useTaskSkills() {
  const [skills, setSkills] = useState(cache || []);
  const [loading, setLoading] = useState(!cache);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listTaskSkills();
      cache = list;
      setSkills(list);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!cache) load();
  }, [load]);

  const labelFor = useCallback(
    (code) => {
      const found = skills.find((s) => s.code === code);
      return found ? found.label : code;
    },
    [skills],
  );

  return { skills, loading, error, reload: load, labelFor };
}

export { useTaskSkills };
