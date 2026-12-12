// Shared API error normalisation and the code -> Portuguese message table.
//
// Backend error bodies (gap-e4 §2, gap-e5 §0.2):
//   business rule : { message: "CODE" }                      (+ extra fields on some 409s)
//   validation    : 400 { message: "Bad Request", errors: [{ message, field | path }] }
//   AI failure    : 500 { message: "AI_GENERATION_FAILED" | "AI_INVALID_OUTPUT", error }
//   unhandled     : 500 { message: "An unexpected error occurred", error }
//   401           : { message: "Missing or invalid token" | "Invalid or expired token" | "Educator not found" }
//
// `code` is always the backend `message` verbatim (as the mobile app does).
// Network and timeout failures get the synthetic codes NETWORK / TIMEOUT.
// Never log request bodies, tokens or clinical data from these objects.

export const NETWORK_MESSAGE =
  "Sem conexão com a internet. Verifique a rede e tente novamente.";
export const TIMEOUT_MESSAGE =
  "O servidor demorou para responder. Tente novamente.";
export const GENERIC_MESSAGE = "Não foi possível concluir. Tente novamente.";
export const VALIDATION_MESSAGE =
  "Verifique os dados informados e tente novamente.";

// Verbatim copy from the specs (gap-e4 §2, gap-e5 §3.3/§7.5/§8.8, gap-e1-3 §2.x).
// Screens override any entry through messageFor(err, fallbacks).
// Intentionally NOT translated here (screens map them by context, per spec):
// SESSION_NOT_FOUND, SESSION_NOT_FINISHED, STUDENT_NOT_FOUND, RESPONSE_NOT_FOUND,
// HAS_FUTURE_APPOINTMENTS (needs `count`).
export const ERROR_MESSAGES = {
  // Auth / account (gap-e4 §2)
  TOO_MANY_REQUESTS:
    "Muitas solicitações de código. Aguarde alguns minutos e tente de novo.",
  INVALID_TOKEN: "Código inválido. Confira os 6 dígitos e tente novamente.",
  EXPIRED_TOKEN: "Código vencido. Solicite um novo código.",
  PASSWORD_SAME_AS_OLD: "A nova senha não pode ser igual à anterior.",
  TOO_MANY_ATTEMPTS:
    "Muitas tentativas incorretas. Solicite um novo código para continuar.",
  INVALID_CURRENT_PASSWORD: "A senha atual está incorreta.",

  // Evolution
  EVOLUTION_ALREADY_EXISTS: "Esta sessão já tem evolução registrada.",
  INVALID_ATTEMPTS:
    "O número de acertos não pode passar do número de tentativas.",
  INVALID_PLAN: "Este plano não pode ser usado para a evolução da sessão.",
  GOAL_NOT_IN_PLAN: "Uma das metas não pertence ao plano escolhido.",
  PLAN_NOT_EDITABLE: "O plano já foi encerrado e não pode ser alterado.",
  EVOLUTION_NOT_FOUND: "Evolução não encontrada.",

  // AI
  AI_GENERATION_FAILED:
    "Não foi possível gerar a sugestão agora. Tente novamente em instantes.",
  AI_INVALID_OUTPUT:
    "A resposta da IA veio inválida. Tente gerar a sugestão novamente.",

  // Scales
  SCALE_NOT_FOUND: "Escala não encontrada.",
  SCALE_INACTIVE: "Esta escala não está mais disponível para novas aplicações.",
  DRAFT_ALREADY_EXISTS:
    "Já existe um rascunho desta escala para este paciente. Retome o rascunho.",
  ITEM_NOT_IN_SCALE: "Uma das respostas não pertence a esta escala.",
  INVALID_ANSWER_VALUE:
    "Uma das respostas tem um valor que a escala não aceita.",
  SCALE_INCOMPLETE: "Responda todos os itens para concluir a escala.",
  APPLICATION_NOT_EDITABLE:
    "Esta aplicação já foi concluída e não pode ser alterada.",
  APPLICATION_NOT_FOUND: "Aplicação não encontrada.",
  INVALID_APPOINTMENT:
    "O atendimento escolhido não pertence a este paciente. Escolha outro.",
  NO_ANSWERS_YET:
    "Responda ao menos um item antes de gerar a interpretação.",

  // Anamnese
  NO_ANSWERS_TO_SUMMARIZE:
    "A anamnese ainda não tem respostas para resumir. Preencha-a antes.",
  TEMPLATE_NOT_FOUND: "O modelo desta anamnese não foi encontrado.",
  TEMPLATE_HAS_RESPONSES:
    "Este modelo já tem respostas e não pode ser alterado.",

  // Reports
  SECTION_NOT_ALLOWED:
    "Uma das seções escolhidas não está disponível para este tipo de relatório.",
  INVALID_PERIOD:
    "O período é inválido: a data inicial deve ser anterior à final e o intervalo, de até 365 dias.",
  REPORT_EMPTY_PERIOD:
    "Não há dados do paciente neste período. Escolha outro período.",
  REPORT_NOT_FOUND: "Relatório não encontrado.",

  // Notifications / lists
  NOTIFICATION_NOT_FOUND: "Notificação não encontrada.",
  INVALID_CURSOR: "Não foi possível carregar mais itens. Atualize a lista.",

  // Access (403)
  UNAUTHORIZED: "Você não tem acesso a este item.",

  // Team / clinic (gap-e5 §3.3, §8.8)
  FORBIDDEN_ROLE: "Só a administração da equipe pode fazer isso.",
  TOO_MANY_INVITES:
    "A equipe já tem 20 convites ativos. Revogue algum antes de criar outro.",
  LAST_ADMIN:
    "A equipe precisa de pelo menos um administrador(a). Promova outra pessoa antes.",
  MEMBER_NOT_FOUND: "Este membro já saiu da equipe.",
  INVITE_NOT_FOUND: "Este convite já não existe.",
  ALREADY_IN_CLINIC: "Você já faz parte de uma equipe.",
  INVITE_INVALID:
    "Convite inválido ou vencido. Peça um novo código para quem convidou você.",
  NOT_IN_CLINIC: "Você ainda não faz parte de uma equipe.",
  NOT_IN_SAME_CLINIC: "Esta pessoa não faz parte da sua equipe.",
  SHARE_NOT_FOUND: "Este compartilhamento não existe mais.",

  // Patients
  STUDENT_ARCHIVED:
    "Este paciente está arquivado. Reative-o para criar novos registros.",
  STUDENT_NOT_ASSIGNED_TO_CURRENT_EDUCATOR:
    "Este paciente não está sob os seus cuidados.",
  NEW_EDUCATOR_NOT_FOUND: "O novo responsável não foi encontrado.",

  // Agenda (gap-e1-3 §2.3, gap-e5 §7.5)
  APPOINTMENT_CONFLICT: "Já existe um atendimento nesse horário",
  APPOINTMENT_NOT_EDITABLE:
    "Este atendimento não permite alterar horário, tipo ou duração, ou o novo horário já passou.",
  INVALID_STATUS_TRANSITION: "Essa mudança de status não é permitida.",
  NOT_FOUND: "Atendimento não encontrado",
  SERIES_TOO_LONG:
    "A série passa de 6 meses. Reduza o número de atendimentos ou a frequência.",
  APPOINTMENT_NOT_IN_SERIES: "Este atendimento não faz parte desta série.",
  SERIES_NOT_FOUND: "Série de atendimentos não encontrada.",

  // Plans (gap-e1-3 §2.9)
  ACTIVE_PDI_ALREADY_EXISTS: "Este paciente já tem um PDI ativo.",
  GOAL_ACHIEVED_CANNOT_BE_REMOVED: "Uma meta atingida não pode ser removida.",
  DUPLICATE_GOAL_ID:
    "Há uma meta duplicada. Reabra a edição e tente novamente.",
  GOAL_NOT_FOUND: "Uma meta não foi encontrada. Atualize o plano.",
  PLAN_WITHOUT_GOALS: "Inclua pelo menos uma meta.",
  TOO_MANY_GOALS: "O plano aceita no máximo 10 metas.",
  PLAN_NOT_FOUND: "Plano não encontrado",
  SUGGESTION_NOT_APPLICABLE: "Esta sugestão não se aplica mais",
  SUGGESTION_ALREADY_RESOLVED: "Esta sugestão já foi resolvida",

  // Activities (gap-e5 §8.8)
  INVALID_CONTENT:
    "O conteúdo da atividade é inválido. Revise os campos marcados.",
  ALTERNATIVES_NOT_ALLOWED: "Este tipo de atividade não usa alternativas.",
  INVALID_MEDIA_URL:
    "Uma imagem ou um áudio não foi enviado pelo app. Escolha o arquivo de novo.",
  INVALID_SKILL:
    "Uma das habilidades escolhidas não existe mais. Atualize a lista.",
  LIBRARY_TASK_READ_ONLY:
    'Atividades prontas não podem ser alteradas. Use "Duplicar para editar".',
  TYPE_CHANGE_NOT_ALLOWED: "O tipo da atividade não pode ser alterado.",
  PRINTABLE_NOT_PLAYABLE:
    "Atividades imprimíveis não entram em cadernos, grupos ou sessões.",
  USE_ANSWER_ROUTE: "Esta atividade não pode ser registrada como jogo.",
  USE_ACTIVITY_RESULT_ROUTE:
    "Este jogo registra o resultado da atividade, não uma resposta.",
  TASK_NOT_IN_NOTEBOOK: "Esta atividade não faz parte do caderno da sessão.",
};

const NORMALIZED = "__apiError";

function readFieldErrors(body) {
  const out = {};
  if (!body || !Array.isArray(body.errors)) return out;
  body.errors.forEach((e) => {
    if (!e) return;
    let field = e.field ?? e.path;
    if (Array.isArray(field)) field = field.join(".");
    if (!field) return;
    if (!(field in out)) out[field] = e.message || VALIDATION_MESSAGE;
  });
  return out;
}

/**
 * Normalise anything thrown by axios (or already normalised) into
 * { status, code, message, fieldErrors, data, isNetwork, isTimeout, isCanceled, isValidation }.
 * - status: HTTP status, 0 when there was no response.
 * - code: backend body `message` verbatim; "NETWORK" | "TIMEOUT" | "CANCELED" | null.
 * - message: Portuguese text for the user (table above, then generic).
 * - data: raw response body (read 409 extras from here: conflictingAppointmentId,
 *   count, evolutionId, activePlanId, resultId, applicationId...).
 */
export function normalizeApiError(err) {
  if (err && err[NORMALIZED]) return err;

  const response = err && err.response;
  const status = response ? response.status : 0;
  const body = response ? response.data : undefined;
  const axiosCode = err && err.code;

  const isCanceled =
    axiosCode === "ERR_CANCELED" || (err && err.name === "CanceledError");
  const isTimeout =
    !response && (axiosCode === "ECONNABORTED" || axiosCode === "ETIMEDOUT");
  const isNetwork = !response && !isTimeout && !isCanceled;

  let code = null;
  if (body && typeof body === "object" && typeof body.message === "string") {
    code = body.message;
  } else if (isTimeout) {
    code = "TIMEOUT";
  } else if (isCanceled) {
    code = "CANCELED";
  } else if (isNetwork) {
    code = "NETWORK";
  }

  const fieldErrors = readFieldErrors(body);
  const isValidation =
    status === 400 && !!body && Array.isArray(body.errors);

  let message;
  if (isTimeout) message = TIMEOUT_MESSAGE;
  else if (isNetwork) message = NETWORK_MESSAGE;
  else if (code && ERROR_MESSAGES[code]) message = ERROR_MESSAGES[code];
  else if (isValidation) message = VALIDATION_MESSAGE;
  else message = GENERIC_MESSAGE;

  return {
    [NORMALIZED]: true,
    status,
    code,
    message,
    fieldErrors,
    data: body,
    isNetwork,
    isTimeout,
    isCanceled,
    isValidation,
  };
}

/**
 * Pick the message a screen should show.
 * Precedence: fallbacks[code] > fallbacks[status] > fallbacks.network / fallbacks.timeout
 *             > shared table[code] > generic network/timeout > fallbacks.default > generic.
 *
 *   messageFor(err, { 403: "Você não tem acesso a esta sessão.",
 *                     SESSION_NOT_FINISHED: "...", default: "Não foi possível salvar a evolução." })
 */
export function messageFor(err, fallbacks = {}) {
  const e = normalizeApiError(err);
  if (e.code && fallbacks[e.code]) return fallbacks[e.code];
  if (e.status && fallbacks[e.status]) return fallbacks[e.status];
  if (e.isNetwork && fallbacks.network) return fallbacks.network;
  if (e.isTimeout && fallbacks.timeout) return fallbacks.timeout;
  if (e.code && ERROR_MESSAGES[e.code]) return ERROR_MESSAGES[e.code];
  if (e.isNetwork) return NETWORK_MESSAGE;
  if (e.isTimeout) return TIMEOUT_MESSAGE;
  if (fallbacks.default) return fallbacks.default;
  if (e.isValidation) return VALIDATION_MESSAGE;
  return GENERIC_MESSAGE;
}

/** True when a retry button makes sense (network, timeout or 5xx). */
export function isRetryable(err) {
  const e = normalizeApiError(err);
  return e.isNetwork || e.isTimeout || e.status >= 500;
}
