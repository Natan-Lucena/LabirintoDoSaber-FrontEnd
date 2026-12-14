// Patient status and pendings (gap-e5 §6.4, PAC-10). Pure helpers, no UI.
// The client never computes the status: labels come from the server's `primaryStatus`.
// Ported from M:src/features/patients/overview/labels.ts and pendings.ts.
import api, { getApiError } from "../../api/client";

/** Label for PatientOverview.primaryStatus; undefined when there is no overview or the value is unknown. */
export function primaryStatusLabel(overview) {
  if (!overview) return undefined;
  switch (overview.primaryStatus) {
    case "PDI_ACTIVE":
      return "PDI ativo";
    case "ASSESSMENT_PENDING":
      return "Avaliação pendente";
    case "PLAN_REVIEW":
      return overview.activePlan ? `${overview.activePlan.type} em revisão` : "Plano em revisão";
    case "NO_PLAN":
      return "Sem plano";
    default:
      return undefined;
  }
}

/** Status text for a card: server status, else the first learning topic (fallback rule). */
export function statusOrTopic(overview, student) {
  const label = primaryStatusLabel(overview);
  if (label) return label;
  const topics = Array.isArray(student?.learningTopics) ? student.learningTopics : [];
  return topics[0] || "";
}

/** Row label for one pending; undefined for an unknown kind (the row is hidden). */
export function pendingLabel(pending) {
  if (!pending) return undefined;
  const many = pending.count > 1;
  switch (pending.kind) {
    case "EVOLUTION_PENDING":
      return many ? `${pending.count} evoluções pendentes` : "Evolução pendente";
    case "PLAN_REVIEW_DUE":
      return "Revisão do plano vencida";
    case "SCALE_DRAFT":
      return many ? `${pending.count} escalas em rascunho` : "Escala em rascunho";
    case "ANAMNESIS_MISSING":
      return "Anamnese não preenchida";
    default:
      return undefined;
  }
}

/** Known pendings only (unknown kinds dropped). */
export function visiblePendings(overview) {
  const list = Array.isArray(overview?.pendings) ? overview.pendings : [];
  return list.filter((p) => pendingLabel(p) !== undefined);
}

/** Detail tab keys of /alunos/:studentId (state.openTab). */
export const PATIENT_TABS = {
  progresso: "progresso",
  sessoes: "sessoes",
  planos: "planos",
  evolucao: "evolucao",
  avaliacoes: "avaliacoes",
  documentos: "documentos",
  anamnese: "anamnese",
};

/**
 * Where a pending row leads (ROUTES_AND_SEAMS §2.3):
 *   { type: "route", to, state? }   navigate(to, { state })
 *   { type: "tab", tab }            the patient's own tab (on the detail: switch tab; elsewhere:
 *                                   navigate(`/alunos/${studentId}`, { state: { openTab: tab } }))
 *   { type: "scale", applicationId } resolve with openScaleDraft()
 * undefined for an unknown kind.
 */
export function pendingTarget(pending, studentId) {
  switch (pending?.kind) {
    case "EVOLUTION_PENDING":
      return pending.targetId
        ? {
            type: "route",
            to: `/evolucao/sessao/${encodeURIComponent(pending.targetId)}`,
            state: { studentId, from: "patient" },
          }
        : { type: "route", to: "/evolucao" };
    case "PLAN_REVIEW_DUE":
      return pending.targetId
        ? { type: "route", to: `/planos/${encodeURIComponent(pending.targetId)}` }
        : { type: "tab", tab: PATIENT_TABS.planos };
    case "SCALE_DRAFT":
      return pending.targetId
        ? { type: "scale", applicationId: pending.targetId }
        : { type: "tab", tab: PATIENT_TABS.avaliacoes };
    case "ANAMNESIS_MISSING":
      return { type: "tab", tab: PATIENT_TABS.anamnese };
    default:
      return undefined;
  }
}

export const PENDING_GONE_MESSAGE = "Este item não está mais disponível.";

/**
 * SCALE_DRAFT with targetId: GET /scale-application/:id → apply screen of its templateId.
 * Returns the path to navigate to, or null when the draft no longer exists (404: show
 * PENDING_GONE_MESSAGE as a toast). Other errors are rethrown.
 */
export async function scaleDraftPath(applicationId, studentId) {
  try {
    const { data } = await api.get(`/scale-application/${encodeURIComponent(applicationId)}`);
    const templateId = data?.templateId;
    if (!templateId) return null;
    const q = new URLSearchParams({ studentId: data.studentId || studentId, applicationId });
    return `/avaliacoes/aplicar/${encodeURIComponent(templateId)}?${q.toString()}`;
  } catch (err) {
    if (getApiError(err).status === 404) return null;
    throw err;
  }
}

/**
 * One helper for every caller: follows a pending row. `onTab(tab)` is optional — when absent
 * (e.g. Home), tab targets open the patient detail on that tab. `toast` from useToast().
 */
export async function followPending({ pending, studentId, navigate, onTab, toast }) {
  const target = pendingTarget(pending, studentId);
  if (!target) return;
  if (target.type === "route") {
    navigate(target.to, target.state ? { state: target.state } : undefined);
    return;
  }
  if (target.type === "tab") {
    if (onTab) onTab(target.tab);
    else navigate(`/alunos/${encodeURIComponent(studentId)}`, { state: { openTab: target.tab } });
    return;
  }
  try {
    const path = await scaleDraftPath(target.applicationId, studentId);
    if (path) navigate(path);
    else if (toast) toast.info(PENDING_GONE_MESSAGE);
  } catch (err) {
    if (toast) toast.error("Não foi possível abrir este item. Tente novamente.");
  }
}
