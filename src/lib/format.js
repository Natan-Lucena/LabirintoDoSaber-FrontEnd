// Small text/number helpers shared by several fronts.

/** First word of a name ("Ana Clara Souza" -> "Ana"). */
export function firstName(name) {
  return String(name || "").trim().split(/\s+/)[0] || "";
}

/** plural(1, "sessão", "sessões") -> "1 sessão"; plural(3, …) -> "3 sessões". */
export function plural(n, singular, pluralForm) {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

/** Fraction 0–1 -> "73%" (API accuracies are fractions, gap-e4 §E). */
export function formatPercent(fraction) {
  if (fraction === null || fraction === undefined || Number.isNaN(Number(fraction))) return "—";
  return `${Math.round(Number(fraction) * 100)}%`;
}

/** Cap a counter for badges: 120 -> "99+". */
export function capCount(n, max = 99) {
  return n > max ? `${max}+` : String(n);
}
