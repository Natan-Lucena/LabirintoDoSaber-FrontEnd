// Cross-front navigation from the agenda (ROUTES_AND_SEAMS §2.3, src/pages/session/FLOW_CONTRACT.md).
import {
  appointmentReminderMessage,
  buildWhatsAppUrl,
  whatsappNumber,
} from "../../lib/whatsapp";

/**
 * Start a session from a PENDING appointment. Target contract the session front (F5)
 * implements: navigate("/Session", { state: { studentId, appointmentId, student? } }).
 * Only non-clinical display fields of the student are passed.
 */
export function sessionStartTarget(appointment, student) {
  const state = { studentId: appointment.studentId, appointmentId: appointment.id };
  if (student) {
    state.student = {
      id: student.id,
      name: student.name,
      age: student.age,
      photoUrl: student.photoUrl || null,
    };
  }
  return { to: "/Session", options: { state } };
}

/** "Registrar evolução" for a COMPLETED appointment matched in GET /session-evolution/pending. */
export function evolutionTarget(pending, appointment) {
  return {
    to: `/evolucao/sessao/${encodeURIComponent(pending.sessionId)}`,
    options: { state: { studentId: appointment.studentId, from: "agenda" } },
  };
}

/** wa.me reminder URL for a PENDING appointment, or null when the student has no phone. */
export function reminderUrl(appointment, student) {
  if (!appointment || !student || appointment.status !== "PENDING") return null;
  const number = whatsappNumber(student);
  if (!number) return null;
  return buildWhatsAppUrl(
    number,
    appointmentReminderMessage({
      guardianName: student.guardianName,
      studentName: student.name,
      scheduledAt: appointment.scheduledAt,
    })
  );
}

/** Map of pending evolutions by appointmentId. */
export function pendingByAppointment(pendingList) {
  const map = new Map();
  (pendingList || []).forEach((p) => {
    if (p && p.appointmentId && !map.has(p.appointmentId)) map.set(p.appointmentId, p);
  });
  return map;
}
