// Resume an open session (SES-03 + SES-05; gap-e1-3 §2.5, M:src/features/sessions/StudentStep.tsx).
//
// A session can be resumed when this browser started it (local flow in localStorage) or when it is
// linked to a notebook on the server (taskNotebookId): the notebook defines the task order. A
// group/single-activity session started elsewhere can only be finished ("Encerrar agora").
import { listNotebooks, notebookTaskIds } from "../../api/sessions";
import { localFlowFor, pickStudent } from "./flowState";

export const RESUME_NOTEBOOK_GONE = "O caderno desta sessão não está mais disponível.";
export const RESUME_FAILED = "Não foi possível retomar a sessão agora.";
export const CHECK_OPEN_FAILED = "Não foi possível verificar sessões em andamento.";
export const FINISH_OPEN_FAILED = "Não foi possível encerrar a sessão agora.";

export function canResumeSession(session) {
  return !!session && (!!localFlowFor(session) || !!session.taskNotebookId);
}

/**
 * Router state for /SessionInit that resumes `session` (see FLOW_CONTRACT.md §2.7).
 * Throws an Error whose message is user-facing copy.
 */
export async function buildResumeState(session, student) {
  const local = localFlowFor(session);
  const base = {
    sessionId: session.id,
    studentId: session.studentId || (student && student.id),
    student: pickStudent(student),
    sessionName: session.name || (local && local.sessionName) || "",
    appointmentId: session.appointmentId || (local && local.appointmentId) || undefined,
    resume: true,
  };
  if (local && local.taskIds && local.taskIds.length) {
    return { ...base, content: local.content, taskIds: local.taskIds };
  }
  if (session.taskNotebookId) {
    let notebooks;
    try {
      notebooks = await listNotebooks();
    } catch (e) {
      throw new Error(RESUME_FAILED);
    }
    const item = notebooks.find((i) => ((i && i.notebook) || i || {}).id === session.taskNotebookId);
    if (!item) throw new Error(RESUME_NOTEBOOK_GONE);
    const nb = item.notebook || item;
    return {
      ...base,
      content: { kind: "notebook", id: nb.id, name: nb.description || nb.name || "Caderno" },
      taskIds: notebookTaskIds(item),
    };
  }
  throw new Error(RESUME_FAILED);
}
