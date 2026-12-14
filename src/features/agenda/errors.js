// Agenda error copy (gap-e1-3 §2.3, gap-e5 §7.5; M:src/features/agenda/errors.ts).
// Web vocabulary: "aluno" instead of the mobile "paciente" (PARITY_PLAN decision).
import { getApiError } from "../../api/client";

export const CONFLICT_MESSAGE = "Já existe um atendimento nesse horário";
export const ALL_CONFLICT_MESSAGE =
  "Todos os horários desta série já estão ocupados. Escolha outro horário.";
export const ARCHIVED_MESSAGE =
  "Este aluno está arquivado. Reative-o na ficha para agendar.";
export const ARCHIVED_DETAIL_NOTICE =
  "Aluno arquivado. Reative-o na ficha para agendar de novo.";
export const NOT_FOUND_MESSAGE = "Atendimento não encontrado";
export const LOAD_ERROR_MESSAGE = "Não foi possível carregar o atendimento.";
export const GENERIC_ACTION_MESSAGE = "Não foi possível concluir a ação. Tente novamente.";
export const NO_PHONE_MESSAGE = "Aluno sem telefone cadastrado";

const CODE_MESSAGES = {
  APPOINTMENT_CONFLICT: CONFLICT_MESSAGE,
  APPOINTMENT_NOT_EDITABLE:
    "Este atendimento não permite alterar horário, tipo ou duração, ou o novo horário já passou.",
  STUDENT_ARCHIVED: ARCHIVED_MESSAGE,
  INVALID_STATUS_TRANSITION: "Essa mudança de status não é permitida.",
  SERIES_TOO_LONG:
    "A série passa de 6 meses. Reduza o número de atendimentos ou a frequência.",
  APPOINTMENT_NOT_IN_SERIES: "Este atendimento não faz parte desta série.",
  SERIES_NOT_FOUND: "Série de atendimentos não encontrada.",
  STUDENT_NOT_FOUND: "Aluno não encontrado.",
  UNAUTHORIZED: "Você não tem acesso a este item.",
};

/** `400 { message: "NOT_FOUND" }` is how /appointment/:id says "does not exist". */
export function isAppointmentNotFound(err) {
  const e = getApiError(err);
  return e.status === 400 && e.code === "NOT_FOUND";
}

export function isSeriesNotFound(err) {
  const e = getApiError(err);
  return e.status === 404 && e.code === "SERIES_NOT_FOUND";
}

/** Id of the appointment that occupies the slot, when the error is a 409 conflict. */
export function conflictingAppointmentId(err) {
  const e = getApiError(err);
  if (e.code !== "APPOINTMENT_CONFLICT") return undefined;
  const id = e.data && e.data.conflictingAppointmentId;
  return typeof id === "string" ? id : undefined;
}

/**
 * Message for any agenda action error. Network/timeout use the shared texts;
 * validation errors keep the generic action text unless a field message exists.
 */
export function appointmentErrorMessage(err) {
  const e = getApiError(err);
  if (e.status === 400 && e.code === "NOT_FOUND") return NOT_FOUND_MESSAGE;
  if (e.code && CODE_MESSAGES[e.code]) return CODE_MESSAGES[e.code];
  if (e.isNetwork || e.isTimeout) return e.message;
  if (e.status === 403) return CODE_MESSAGES.UNAUTHORIZED;
  return GENERIC_ACTION_MESSAGE;
}
