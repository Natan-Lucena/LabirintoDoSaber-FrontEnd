// Shared "Iniciar Sessão" logic of the three step-4 pages (notebook, group, activity).
// See FLOW_CONTRACT.md. Resolves the playable tasks, calls POST /start once (never auto-retried)
// and forwards to /SessionInit; every failure becomes an inline message plus explicit actions.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getApiError, messageFor } from "../../api/client";
import {
  findOpenSession,
  getTasksByIds,
  isPrintableTask,
  listSessionsByStudent,
  sessionIdOf,
  startSession,
} from "../../api/sessions";
import { flowStateOut, isValidSessionName, readFlowState, saveRunningFlow } from "./flowState";

export const START_FAILED = "Não foi possível iniciar a sessão.";
export const TASKS_LOAD_FAILED = "Não foi possível carregar as atividades.";
export const APPOINTMENT_GONE = "Atendimento não encontrado. Inicie a sessão sem vínculo?";
export const NOTEBOOK_REFUSED = "Este caderno não pode ser usado para iniciar a sessão. Escolha outro.";
export const START_UNCONFIRMED = "Não foi possível confirmar o início, mas há uma sessão aberta.";

/**
 * start({ flow, content: { kind, id, name }, taskIds, emptyMessage })
 *   flow = readFlowState(...) result; content.kind "notebook" sends taskNotebookId = content.id.
 * Returns { start, starting, error, actions, fail, clear }:
 *   error   string | null (render with <StartAlert />)
 *   actions [{ key, label, onClick, primary? }]
 */
export function useStartSession() {
  const navigate = useNavigate();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState(null);
  const [actions, setActions] = useState([]);
  const busyRef = useRef(false);
  const lastRef = useRef(null);

  const clear = useCallback(() => {
    setError(null);
    setActions([]);
  }, []);

  const fail = useCallback((message, nextActions = []) => {
    setError(message);
    setActions(nextActions);
  }, []);

  const goInit = useCallback(
    (sessionId, attempt, appointmentId) => {
      const { flow, content, tasks } = attempt;
      const taskIds = tasks.map((t) => t.id);
      saveRunningFlow({
        sessionId,
        studentId: flow.studentId,
        sessionName: flow.sessionName,
        appointmentId,
        content,
        taskIds,
      });
      navigate("/SessionInit", {
        state: {
          sessionId,
          studentId: flow.studentId,
          student: flow.student || undefined,
          sessionName: flow.sessionName,
          appointmentId: appointmentId || undefined,
          content,
          taskIds,
          tasks,
        },
      });
    },
    [navigate]
  );

  const run = useCallback(
    async (attempt, { dropAppointment = false } = {}) => {
      if (busyRef.current) return;
      busyRef.current = true;
      lastRef.current = attempt;
      setStarting(true);
      clear();
      const { flow, content } = attempt;
      const appointmentId = dropAppointment ? undefined : flow.appointmentId || undefined;
      const retry = (opts) => ({
        key: "retry",
        label: "Tentar novamente",
        primary: true,
        onClick: () => run(attempt, opts),
      });
      try {
        if (!attempt.tasks) {
          let loaded;
          try {
            loaded = (await getTasksByIds(attempt.taskIds)).filter((t) => !isPrintableTask(t));
          } catch (err) {
            fail(messageFor(err, { default: TASKS_LOAD_FAILED }), [retry({ dropAppointment })]);
            return;
          }
          if (loaded.length === 0) {
            fail(attempt.emptyMessage);
            return;
          }
          attempt.tasks = loaded;
        }

        try {
          const data = await startSession({
            studentId: flow.studentId,
            name: String(flow.sessionName || "").trim(),
            taskNotebookId: content.kind === "notebook" ? content.id : undefined,
            appointmentId,
          });
          const sessionId = sessionIdOf(data);
          if (!sessionId) {
            fail(START_FAILED, [retry({ dropAppointment })]);
            return;
          }
          goInit(sessionId, attempt, appointmentId);
        } catch (err) {
          const e = getApiError(err);
          if (e.code === "APPOINTMENT_NOT_FOUND") {
            fail(APPOINTMENT_GONE, [
              {
                key: "unlink",
                label: "Iniciar sem vínculo",
                primary: true,
                onClick: () => run(attempt, { dropAppointment: true }),
              },
            ]);
          } else if (e.code === "NOTEBOOK_NOT_FOUND") {
            fail(NOTEBOOK_REFUSED);
          } else if (e.code === "STUDENT_ARCHIVED") {
            fail(messageFor(err));
          } else if (e.isNetwork || e.isTimeout) {
            // The session may have been created before the connection dropped.
            let open = null;
            try {
              open = findOpenSession(await listSessionsByStudent(flow.studentId));
            } catch (checkErr) {
              open = null;
            }
            if (open) {
              fail(START_UNCONFIRMED, [
                {
                  key: "continue",
                  label: "Continuar sessão aberta",
                  primary: true,
                  onClick: () => goInit(open.id, attempt, open.appointmentId || appointmentId),
                },
              ]);
            } else {
              fail(messageFor(err), [retry({ dropAppointment })]);
            }
          } else {
            fail(START_FAILED, [retry({ dropAppointment })]);
          }
        }
      } finally {
        busyRef.current = false;
        setStarting(false);
      }
    },
    [clear, fail, goInit]
  );

  const start = useCallback(
    ({ flow, content, taskIds, emptyMessage }) => run({ flow, content, taskIds, emptyMessage }),
    [run]
  );

  return { start, starting, error, actions, fail, clear };
}

/** Inline alert block placed right above the sticky action bar. */
export function StartAlert({ error, actions }) {
  if (!error) return null;
  return (
    <div className="sflow-alert" role="alert">
      <p className="sflow-alert__text">{error}</p>
      {actions && actions.length > 0 && (
        <div className="sflow-alert__actions">
          {actions.map((a) => (
            <button
              key={a.key}
              type="button"
              className={`ds-btn ${a.primary ? "ds-btn--primary" : "ds-btn--secondary"}`}
              onClick={a.onClick}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Reads the flow from router state and redirects (replace) when it is incomplete:
 * no student -> /Session; no valid session name -> /SessionTitle (with the state).
 * Returns { flow, ok }; render nothing while !ok.
 */
export function useFlowGuard({ needName = true } = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const flow = useMemo(() => readFlowState(location.state), [location.state]);
  const hasStudent = !!flow.studentId;
  const hasName = isValidSessionName(flow.sessionName);

  useEffect(() => {
    if (!hasStudent) {
      navigate("/Session", { replace: true });
    } else if (needName && !hasName) {
      navigate("/SessionTitle", { replace: true, state: flowStateOut(flow) });
    }
  }, [hasStudent, hasName, needName, flow, navigate]);

  return { flow, ok: hasStudent && (!needName || hasName) };
}
