// Archive / reactivate flow of the patient detail (gap-e5 §6.5). Owner only.
// archive(): confirm -> PUT status ARCHIVED (never with the flag first) -> on 409
// HAS_FUTURE_APPOINTMENTS a second confirm -> resend with cancelFutureAppointments.
import { useCallback, useRef, useState } from "react";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/Toast";
import { getApiError } from "../../api/client";
import { messageFor } from "../../api/errors";
import { updateStudentStatus } from "../../api/students";

/**
 * @param {{ student: object, onUpdated: (s: object) => void, onNotFound?: () => void }} args
 * @returns {{ archive: () => Promise<void>, reactivate: () => Promise<void>, busy: boolean }}
 */
export default function useArchivePatient({ student, onUpdated, onNotFound }) {
  const confirm = useConfirm();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const run = useCallback(async (fn) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await fn();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const handleError = useCallback(
    (err, forbiddenMessage) => {
      const e = getApiError(err);
      if (e.status === 404 && e.code === "STUDENT_NOT_FOUND") {
        if (onNotFound) onNotFound();
        return;
      }
      if (e.status === 403) {
        toast.error(forbiddenMessage);
        return;
      }
      toast.error(messageFor(err));
    },
    [onNotFound, toast]
  );

  const archive = useCallback(
    () =>
      run(async () => {
        const name = student?.name || "o paciente";
        const first = await confirm({
          title: `Arquivar ${name}?`,
          message:
            "O paciente sai da lista, da contagem e das notificações. Os registros continuam guardados e você pode reativá-lo depois.",
          confirmLabel: "Arquivar",
          cancelLabel: "Manter",
          tone: "danger",
        });
        if (!first) return;

        const done = (updated) => {
          toast.success("Paciente arquivado");
          onUpdated(updated);
        };

        try {
          done(await updateStudentStatus(student.id, "ARCHIVED"));
          return;
        } catch (err) {
          const e = getApiError(err);
          if (!(e.status === 409 && e.code === "HAS_FUTURE_APPOINTMENTS")) {
            handleError(err, "Só quem cadastrou o paciente pode arquivá-lo.");
            return;
          }
          const count = e.data && e.data.count;
          const message =
            typeof count === "number"
              ? `${name} tem ${count} atendimento(s) futuro(s). Ao arquivar, eles serão cancelados.`
              : "Este paciente tem atendimentos futuros. Ao arquivar, eles serão cancelados.";
          const second = await confirm({
            title: "Atendimentos futuros",
            message,
            confirmLabel: "Cancelar atendimentos e arquivar",
            cancelLabel: "Manter",
            tone: "danger",
          });
          if (!second) return;
        }

        try {
          done(await updateStudentStatus(student.id, "ARCHIVED", { cancelFutureAppointments: true }));
        } catch (err) {
          handleError(err, "Só quem cadastrou o paciente pode arquivá-lo.");
        }
      }),
    [run, student, confirm, toast, onUpdated, handleError]
  );

  const reactivate = useCallback(
    () =>
      run(async () => {
        try {
          const updated = await updateStudentStatus(student.id, "ACTIVE");
          toast.success("Paciente reativado");
          onUpdated(updated);
        } catch (err) {
          handleError(err, "Só quem cadastrou o paciente pode reativá-lo.");
        }
      }),
    [run, student, toast, onUpdated, handleError]
  );

  return { archive, reactivate, busy };
}

export { useArchivePatient };
