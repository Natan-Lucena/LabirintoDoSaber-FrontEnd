import { useCallback, useEffect, useRef } from "react";

export const MAX_GAME_COUNT = 50;
export const MAX_GAME_DURATION_MS = 3600000;

function clamp(value, min, max) {
  const safe = Number.isFinite(value) ? Math.trunc(value) : min;
  return Math.min(max, Math.max(min, safe));
}

/** Contract limits: attempts 1-50, errors 0-50, durationMs 0-3 600 000. */
export function clampGameResult(input) {
  return {
    completed: input.completed,
    correct: input.correct,
    attempts: clamp(input.attempts, 1, MAX_GAME_COUNT),
    errors: clamp(input.errors, 0, MAX_GAME_COUNT),
    durationMs: clamp(input.durationMs, 0, MAX_GAME_DURATION_MS),
  };
}

/** Result of a finished game (before clamping). */
export function toGameResult(state, durationMs) {
  return {
    completed: true,
    correct: state.errors === 0,
    attempts: state.attempts,
    errors: state.errors,
    durationMs,
  };
}

/**
 * Returns `report(state)`: builds the clamped result and calls `onFinish`
 * exactly once for the lifetime of the mounted component (StrictMode safe).
 */
export function useGameReporter(onFinish) {
  const startRef = useRef(null);
  if (startRef.current === null) {
    startRef.current = Date.now();
  }
  const reportedRef = useRef(false);
  const callbackRef = useRef(onFinish);
  useEffect(() => {
    callbackRef.current = onFinish;
  }, [onFinish]);

  return useCallback((state) => {
    if (reportedRef.current) {
      return;
    }
    reportedRef.current = true;
    const duration = Math.max(0, Date.now() - startRef.current);
    const result = clampGameResult(toGameResult(state, duration));
    if (typeof callbackRef.current === "function") {
      callbackRef.current(result);
    }
  }, []);
}
