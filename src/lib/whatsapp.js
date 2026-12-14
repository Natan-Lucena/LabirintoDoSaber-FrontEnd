// WhatsApp wa.me links (gap-e1-3 §2.4, G-53). No API; nothing recorded on the backend.
import { formatDateShort, formatTime, weekdayName, weekdayPreposition } from "./dates";

function digits(value) {
  return String(value || "").replace(/\D/g, "");
}

/** guardianPhone if it has digits, else phonenumber; 10–11 digits get "55". null when none. */
export function whatsappNumber(student) {
  if (!student) return null;
  let n = digits(student.guardianPhone);
  if (!n) n = digits(student.phonenumber);
  if (!n) return null;
  if (n.length === 10 || n.length === 11) n = `55${n}`;
  return n;
}

export function buildWhatsAppUrl(number, message) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function greeting(guardianName) {
  return guardianName ? `Olá, ${guardianName}!` : "Olá!";
}

/** Reminder for a PENDING appointment. */
export function appointmentReminderMessage({ guardianName, studentName, scheduledAt }) {
  return `${greeting(guardianName)} Passando para lembrar do atendimento de ${studentName} ${weekdayPreposition(
    scheduledAt
  )} ${weekdayName(scheduledAt)}, ${formatDateShort(scheduledAt)}, às ${formatTime(
    scheduledAt
  )}. Qualquer imprevisto, é só avisar por aqui.`;
}

/** Contact from the patient detail. */
export function contactMessage({ guardianName, educatorName, studentName }) {
  return educatorName
    ? `${greeting(guardianName)} Tudo bem? Aqui é ${educatorName}, do acompanhamento de ${studentName}.`
    : `${greeting(guardianName)} Tudo bem? Falo sobre o acompanhamento de ${studentName}.`;
}

export const NO_PHONE_MESSAGE = "Paciente sem telefone cadastrado";
export const OPEN_FAILED_MESSAGE = "Não foi possível abrir o WhatsApp";

/** Opens the link in a new tab. Returns false when the browser blocked it. */
export function openWhatsApp(url) {
  const w = window.open(url, "_blank", "noopener,noreferrer");
  return w !== null;
}
