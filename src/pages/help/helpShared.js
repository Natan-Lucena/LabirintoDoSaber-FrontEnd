// Shared bits of the help centre (gap-e5 §10.1): data hook, duration and video rules.
import { useCallback, useEffect, useRef, useState } from "react";
import { listHelpTutorials } from "../../api/help";

/** "{N} min", N = max(1, round(durationSeconds / 60)). */
export function durationMinutes(durationSeconds) {
  const n = Math.round(Number(durationSeconds || 0) / 60);
  return Math.max(1, Number.isFinite(n) ? n : 1);
}

/** Only https URLs count as a video; http or empty = no video. */
export function playableVideoUrl(tutorial) {
  const url = tutorial && typeof tutorial.videoUrl === "string" ? tutorial.videoUrl.trim() : "";
  return /^https:\/\//i.test(url) ? url : null;
}

/** HLS needs native support (Safari); without hls.js other browsers cannot play it. */
export function canPlayVideoUrl(url) {
  if (!url) return false;
  if (!/\.m3u8(\?|#|$)/i.test(url)) return true;
  try {
    const v = document.createElement("video");
    return !!(v.canPlayType && v.canPlayType("application/vnd.apple.mpegurl"));
  } catch {
    return false;
  }
}

/** Splits the server list (already ordered) into the featured card and the rest. */
export function splitFeatured(tutorials) {
  const featured = tutorials.find((t) => t && t.featured) || null;
  const rest = featured ? tutorials.filter((t) => t !== featured) : tutorials;
  return { featured, rest };
}

/** GET /help/tutorials with loading / error / reload. */
export function useHelpTutorials() {
  const [state, setState] = useState({ status: "loading", items: [] });
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqRef.current;
    setState((s) => ({ ...s, status: "loading" }));
    try {
      const items = await listHelpTutorials();
      if (id === reqRef.current) setState({ status: "ready", items });
    } catch (err) {
      if (id === reqRef.current) setState({ status: "error", items: [], error: err });
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      reqRef.current += 1;
    };
  }, [load]);

  return { ...state, reload: load };
}

export function PlayIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M8 5.5v13a1 1 0 0 0 1.52.85l10.4-6.5a1 1 0 0 0 0-1.7L9.52 4.65A1 1 0 0 0 8 5.5z" />
    </svg>
  );
}

export function ChevronRightIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}
