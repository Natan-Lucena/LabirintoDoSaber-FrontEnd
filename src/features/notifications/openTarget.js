// Navigation per notification target. Never logs or puts notification bodies in URLs.
import { getScaleApplication } from "../../api/scales";
import { getApiError } from "../../api/client";

export const TARGET_UNAVAILABLE = "NOTIFICATION_TARGET_UNAVAILABLE";

export function hasTarget(n) {
  const t = n && n.target;
  return !!(t && t.type && t.id && ["AGENDA_DAY", "SESSION", "PLAN", "SCALE_APPLICATION"].includes(t.type));
}

/**
 * Navigates to the target. Resolves { opened: boolean }.
 * Rejects with { unavailable: true } on 404 or { failed: true } on other errors.
 */
export async function openTarget(notification, navigate) {
  const target = notification && notification.target;
  if (!hasTarget(notification)) return { opened: false };
  const id = encodeURIComponent(target.id);
  switch (target.type) {
    case "AGENDA_DAY":
      navigate(`/agenda?date=${id}`);
      return { opened: true };
    case "SESSION":
      navigate(`/evolucao/sessao/${id}`, { state: { from: "notification" } });
      return { opened: true };
    case "PLAN":
      navigate(`/planos/${id}`);
      return { opened: true };
    case "SCALE_APPLICATION": {
      let app;
      try {
        app = await getScaleApplication(target.id);
      } catch (err) {
        const status = getApiError(err).status;
        throw Object.assign(new Error("notification target"), status === 404 ? { unavailable: true } : { failed: true });
      }
      if (!app || !app.id) throw Object.assign(new Error("notification target unavailable"), { unavailable: true });
      if (app.status === "DRAFT") {
        navigate(
          `/avaliacoes/aplicar/${encodeURIComponent(app.templateId)}?studentId=${encodeURIComponent(app.studentId)}&applicationId=${encodeURIComponent(app.id)}`
        );
      } else {
        navigate(`/avaliacoes/resultado/${encodeURIComponent(app.id)}`);
      }
      return { opened: true };
    }
    default:
      return { opened: false };
  }
}
