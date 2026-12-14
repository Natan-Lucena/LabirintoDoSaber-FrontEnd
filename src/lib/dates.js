// Pure date helpers. All labels and "today" are computed in America/Sao_Paulo
// (gap-e1-3 §0.7, gap-e4 §2). Date-only values are "YYYY-MM-DD" strings and are
// NEVER produced with toISOString() (that is UTC and shifts the day after 21:00).
// Datetimes from the API are ISO UTC strings.

export const TIME_ZONE = "America/Sao_Paulo";
const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const fmtCache = {};
function fmt(key, options) {
  if (!fmtCache[key]) {
    fmtCache[key] = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, ...options });
  }
  return fmtCache[key];
}

export function isDateOnly(value) {
  return typeof value === "string" && DATE_ONLY_RE.test(value);
}

function toDate(value) {
  if (value instanceof Date) return value;
  if (value === null || value === undefined || value === "") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "YYYY-MM-DD" of a Date/ISO in São Paulo. */
export function toDateOnly(value = new Date()) {
  if (isDateOnly(value)) return value;
  const d = toDate(value);
  if (!d) return "";
  const parts = fmt("ymd", { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t) => (parts.find((p) => p.type === t) || {}).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Today in São Paulo as "YYYY-MM-DD". */
export function todayDateOnly() {
  return toDateOnly(new Date());
}

/** Add n calendar days to a "YYYY-MM-DD" (n may be negative). */
export function addDaysDateOnly(dateOnly, n) {
  const m = DATE_ONLY_RE.exec(dateOnly || "");
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n));
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b ("YYYY-MM-DD"); positive when b is later. */
export function diffDaysDateOnly(a, b) {
  const ma = DATE_ONLY_RE.exec(a || "");
  const mb = DATE_ONLY_RE.exec(b || "");
  if (!ma || !mb) return NaN;
  const ta = Date.UTC(+ma[1], +ma[2] - 1, +ma[3]);
  const tb = Date.UTC(+mb[1], +mb[2] - 1, +mb[3]);
  return Math.round((tb - ta) / 86400000);
}

/**
 * ISO UTC instants for the start (00:00) and end (23:59:59.999) of a São Paulo day.
 * São Paulo has had a fixed UTC-03:00 offset since 2019 (no DST).
 */
export function startOfDayISO(dateOnly) {
  return isDateOnly(dateOnly) ? new Date(`${dateOnly}T00:00:00.000-03:00`).toISOString() : "";
}
export function endOfDayISO(dateOnly) {
  return isDateOnly(dateOnly) ? new Date(`${dateOnly}T23:59:59.999-03:00`).toISOString() : "";
}

/** Combine "YYYY-MM-DD" + "HH:mm" (São Paulo wall clock) into an ISO UTC string ("…Z"). */
export function combineDateTimeISO(dateOnly, time) {
  if (!isDateOnly(dateOnly) || !/^\d{2}:\d{2}$/.test(time || "")) return "";
  return new Date(`${dateOnly}T${time}:00.000-03:00`).toISOString();
}

/** DD/MM/AAAA. Date-only strings are formatted without any time-zone shift. */
export function formatDate(value) {
  if (isDateOnly(value)) {
    const [, y, m, d] = DATE_ONLY_RE.exec(value);
    return `${d}/${m}/${y}`;
  }
  const d = toDate(value);
  return d ? fmt("date", { day: "2-digit", month: "2-digit", year: "numeric" }).format(d) : "";
}

/** dd/mm */
export function formatDateShort(value) {
  const full = formatDate(value);
  return full ? full.slice(0, 5) : "";
}

/** HH:mm in São Paulo. */
export function formatTime(value) {
  const d = toDate(value);
  return d ? fmt("time", { hour: "2-digit", minute: "2-digit", hour12: false }).format(d) : "";
}

/** "DD/MM/AAAA às HH:mm" */
export function formatDateTime(value) {
  const d = toDate(value);
  return d ? `${formatDate(d)} às ${formatTime(d)}` : "";
}

/** "terça-feira" (lowercase). */
export function weekdayName(value) {
  let d = toDate(value);
  if (isDateOnly(value)) d = new Date(`${value}T12:00:00.000-03:00`);
  return d ? fmt("weekday", { weekday: "long" }).format(d).toLowerCase() : "";
}

/** "terça" (without "-feira"). */
export function weekdayShortName(value) {
  return weekdayName(value).replace("-feira", "");
}

/** "no" for sábado/domingo, "na" otherwise (WhatsApp and series copy). */
export function weekdayPreposition(value) {
  const w = weekdayName(value);
  return w === "sábado" || w === "domingo" ? "no" : "na";
}

/** Milliseconds -> "12 s", "3 min 05 s"; null/undefined/NaN -> "—" (gap-e5 B-7). */
export function formatDurationMs(ms) {
  if (ms === null || ms === undefined || Number.isNaN(Number(ms))) return "—";
  const totalSeconds = Math.round(Number(ms) / 1000);
  if (totalSeconds < 60) return `${totalSeconds} s`;
  const min = Math.floor(totalSeconds / 60);
  const sec = String(totalSeconds % 60).padStart(2, "0");
  return `${min} min ${sec} s`;
}

/** Seconds -> same format (session totalTimeSession is still in seconds). */
export function formatDurationSeconds(seconds) {
  if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) return "—";
  return formatDurationMs(Number(seconds) * 1000);
}
