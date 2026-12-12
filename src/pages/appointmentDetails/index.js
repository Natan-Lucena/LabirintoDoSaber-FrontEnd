import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import Navbar from "../../components/ui/NavBar";
import Avatar from "../../components/ui/Avatar";
import StatusBadge from "../../components/ui/StatusBadge";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/Toast";
import {
  cancelAppointmentSeries,
  deleteAppointment,
  getAppointment,
  getAppointmentSeries,
  listAppointments,
  listPendingEvolutions,
  listStudentsForAgenda,
  updateAppointment,
} from "../../api/appointments";
import AppointmentFormModal from "../../features/agenda/AppointmentFormModal";
import SeriesScopeDialog from "../../features/agenda/SeriesScopeDialog";
import {
  ARCHIVED_DETAIL_NOTICE,
  LOAD_ERROR_MESSAGE,
  NOT_FOUND_MESSAGE,
  NO_PHONE_MESSAGE,
  appointmentErrorMessage,
  isAppointmentNotFound,
} from "../../features/agenda/errors";
import {
  cancelFollowingNote,
  isSeriesActive,
  pendingFromHere,
  repetitionLabel,
} from "../../features/agenda/series";
import {
  evolutionTarget,
  reminderUrl,
  sessionStartTarget,
} from "../../features/agenda/navigation";
import { formatDate, formatTime, toDateOnly, weekdayName } from "../../lib/dates";
import { APPOINTMENT_STATUS_LABELS, APPOINTMENT_STATUS_TONES } from "../../lib/labels";
import { openWhatsApp } from "../../lib/whatsapp";

import "./style.css";

const NOT_FOUND_STUDENT = "Aluno não encontrado";

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

export default function AppointmentDetailsPage() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();

  const [phase, setPhase] = useState("loading"); // loading | error | ready
  const [loadError, setLoadError] = useState(null);
  const [appointment, setAppointment] = useState(null);
  const [students, setStudents] = useState([]);
  const [series, setSeries] = useState(null);
  const [seriesLoading, setSeriesLoading] = useState(false);
  const [pending, setPending] = useState(null);
  const [ownIds, setOwnIds] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [form, setForm] = useState(null); // { mode, following }
  const [scope, setScope] = useState(null); // "edit:reschedule" | "edit:edit" | "cancel"

  const loadToken = useRef(0);

  const load = useCallback(
    async (silent) => {
      const token = ++loadToken.current;
      const alive = () => token === loadToken.current;
      if (!silent) {
        setPhase("loading");
        setLoadError(null);
        setAppointment(null);
        setSeries(null);
        setPending(null);
      }

      const [apptRes, studentsRes] = await Promise.allSettled([
        getAppointment(appointmentId),
        listStudentsForAgenda("ALL"),
      ]);
      if (!alive()) return;
      if (apptRes.status === "rejected") {
        setLoadError(apptRes.reason);
        setPhase("error");
        return;
      }
      const appt = apptRes.value;
      setStudents(studentsRes.status === "fulfilled" ? studentsRes.value || [] : []);
      setAppointment(appt);
      setPhase("ready");

      // Secondary data: never blocks the page.
      if (appt.seriesId) {
        setSeriesLoading(true);
        getAppointmentSeries(appt.seriesId)
          .then((s) => alive() && setSeries(s))
          .catch(() => alive() && setSeries(null))
          .finally(() => alive() && setSeriesLoading(false));
      } else {
        setSeries(null);
        setSeriesLoading(false);
      }
      if (appt.status === "COMPLETED") {
        listPendingEvolutions()
          .then((list) => {
            if (!alive()) return;
            setPending((list || []).find((p) => p.appointmentId === appt.id) || null);
          })
          .catch(() => alive() && setPending(null));
      } else {
        setPending(null);
      }
    },
    [appointmentId]
  );

  useEffect(() => {
    setForm(null);
    setScope(null);
    setActionError(null);
    load(false);
    return () => {
      loadToken.current += 1;
    };
  }, [load]);

  // Own appointment ids, only used by the form's "Ver atendimento" link.
  useEffect(() => {
    let alive = true;
    listAppointments()
      .then((list) => {
        if (alive) setOwnIds(new Set((list || []).map((a) => a.id)));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const student = useMemo(
    () => (appointment ? students.find((s) => s.id === appointment.studentId) || null : null),
    [students, appointment]
  );

  const day = appointment ? toDateOnly(appointment.scheduledAt) : null;
  const backTo = day ? `/agenda?date=${day}` : "/agenda";
  const goBack = () => navigate(backTo);

  const run = async (fn, successMessage) => {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
      if (successMessage) toast.success(successMessage);
      await load(true);
      return true;
    } catch (err) {
      setActionError(err);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const cancelSingle = async () => {
    await run(
      () => updateAppointment(appointment.id, { status: "CANCELLED" }),
      "Atendimento cancelado"
    );
  };

  const handleComplete = () =>
    run(
      () => updateAppointment(appointment.id, { status: "COMPLETED" }),
      "Atendimento concluído"
    );

  const handleStart = () => {
    const t = sessionStartTarget(appointment, student);
    navigate(t.to, t.options);
  };

  const url = appointment ? reminderUrl(appointment, student) : null;
  const handleReminder = () => {
    if (!url) return;
    if (openWhatsApp(url) === false) toast.error("Não foi possível abrir o WhatsApp");
  };

  const seriesActive = isSeriesActive(appointment, series);

  const openEdit = (mode) => {
    setActionError(null);
    if (seriesActive) setScope(`edit:${mode}`);
    else setForm({ mode, following: false });
  };

  const handleCancel = async () => {
    setActionError(null);
    if (seriesActive) {
      setScope("cancel");
      return;
    }
    const ok = await confirm({
      title: "Cancelar atendimento?",
      message: "O atendimento fica na agenda como cancelado.",
      cancelLabel: "Manter",
      confirmLabel: "Sim, cancelar",
      tone: "danger",
    });
    if (ok) await cancelSingle();
  };

  const handleScopeThis = async () => {
    if (scope === "cancel") {
      await cancelSingle();
      setScope(null);
    } else {
      setForm({ mode: scope.split(":")[1], following: false });
      setScope(null);
    }
  };

  const handleScopeFollowing = async () => {
    if (scope === "cancel") {
      await run(
        () => cancelAppointmentSeries(appointment.seriesId, appointment.id),
        "Atendimentos cancelados"
      );
      setScope(null);
    } else {
      setForm({ mode: scope.split(":")[1], following: true });
      setScope(null);
    }
  };

  const handleDelete = async () => {
    setActionError(null);
    const ok = await confirm({
      title: "Excluir atendimento?",
      message: "Ele sai da agenda e não pode ser recuperado.",
      cancelLabel: "Manter",
      confirmLabel: "Excluir",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteAppointment(appointment.id);
      toast.success("Atendimento excluído");
      navigate(`/agenda?date=${day}`, { replace: true });
    } catch (err) {
      setActionError(err);
      setBusy(false);
    }
  };

  const handleEvolution = () => {
    const t = evolutionTarget(pending, appointment);
    navigate(t.to, t.options);
  };

  const header = (
    <header className="ds-page-header">
      <div className="ds-page-header__text">
        <button type="button" className="ds-back-link" onClick={goBack}>
          <BackChevronIcon />
          <span>Voltar</span>
        </button>
        <h1 className="ds-page-header__title">Atendimento</h1>
        <p className="ds-page-header__subtitle">Agenda</p>
      </div>
    </header>
  );

  let body;
  if (phase === "loading") {
    body = <LoadingState message="Carregando atendimento..." />;
  } else if (phase === "error") {
    const notFound = isAppointmentNotFound(loadError);
    body = (
      <ErrorState
        title={notFound ? NOT_FOUND_MESSAGE : LOAD_ERROR_MESSAGE}
        onRetry={notFound ? undefined : () => load(false)}
        retryLabel="Tentar de novo"
        secondaryAction={{ label: "Voltar", onClick: goBack }}
      />
    );
  } else if (appointment) {
    const status = appointment.status;
    const studentName = student ? student.name : NOT_FOUND_STUDENT;
    const archived = !!student && student.status === "ARCHIVED";
    const repetition = repetitionLabel({ appointment, series, loading: seriesLoading });
    const when = capitalize(
      `${weekdayName(appointment.scheduledAt)}, ${formatDate(appointment.scheduledAt)}`
    );
    const disabled = busy;
    const seriesBlocked = seriesLoading;
    const tone = status === "CANCELLED" ? "warning" : APPOINTMENT_STATUS_TONES[status] || "neutral";

    body = (
      <>
        <article className="ds-card apd-card">
          <div className="apd-badges">
            <StatusBadge tone={tone}>{APPOINTMENT_STATUS_LABELS[status] || status}</StatusBadge>
            {appointment.seriesId && <StatusBadge tone="neutral">Repete</StatusBadge>}
          </div>

          <div className="apd-student">
            <Avatar src={student ? student.photoUrl : null} name={studentName} size={48} />
            <div className="apd-student__text">
              {student ? (
                <Link className="apd-student__name ds-link" to={`/alunos/${appointment.studentId}`}>
                  {studentName}
                </Link>
              ) : (
                <span className="apd-student__name">{studentName}</span>
              )}
              {archived && <p className="apd-muted">{ARCHIVED_DETAIL_NOTICE}</p>}
            </div>
          </div>

          <dl className="apd-details">
            <div className="apd-details__item">
              <dt>Data</dt>
              <dd>{when}</dd>
            </div>
            <div className="apd-details__item">
              <dt>Horário</dt>
              <dd>{formatTime(appointment.scheduledAt)}</dd>
            </div>
            <div className="apd-details__item">
              <dt>Tipo</dt>
              <dd>{appointment.type || "Não informado"}</dd>
            </div>
            <div className="apd-details__item">
              <dt>Duração</dt>
              <dd>{appointment.durationMinutes} min</dd>
            </div>
            {repetition && (
              <div className="apd-details__item">
                <dt>Repetição</dt>
                <dd>{repetition}</dd>
              </div>
            )}
            <div className="apd-details__item apd-details__item--wide">
              <dt>Observação</dt>
              <dd className="apd-observation">{appointment.observation || "Sem observação"}</dd>
            </div>
          </dl>
        </article>

        <div className="apd-actions">
          {status === "PENDING" && (
            <>
              {!archived && (
                <button
                  type="button"
                  className="ds-btn ds-btn--primary"
                  onClick={handleStart}
                  disabled={disabled}
                >
                  Iniciar sessão
                </button>
              )}
              <div className="apd-action">
                <button
                  type="button"
                  className="ds-btn ds-btn--secondary"
                  onClick={handleReminder}
                  disabled={disabled || !url}
                >
                  Enviar lembrete pelo WhatsApp
                </button>
                {!url && <p className="apd-muted">{NO_PHONE_MESSAGE}</p>}
              </div>
              <button
                type="button"
                className="ds-btn ds-btn--secondary"
                onClick={handleComplete}
                disabled={disabled}
              >
                Marcar como concluído
              </button>
              <button
                type="button"
                className="ds-btn ds-btn--secondary"
                onClick={() => openEdit("reschedule")}
                disabled={disabled || seriesBlocked}
              >
                Remarcar
              </button>
              <button
                type="button"
                className="ds-btn ds-btn--secondary"
                onClick={() => openEdit("edit")}
                disabled={disabled || seriesBlocked}
              >
                Editar
              </button>
              <button
                type="button"
                className="ds-btn ds-btn--danger-soft"
                onClick={handleCancel}
                disabled={disabled || seriesBlocked}
              >
                Cancelar atendimento
              </button>
            </>
          )}

          {status === "CANCELLED" && (
            <>
              <button
                type="button"
                className="ds-btn ds-btn--primary"
                onClick={() => setForm({ mode: "reactivate", following: false })}
                disabled={disabled}
              >
                Reativar
              </button>
              <button
                type="button"
                className="ds-btn ds-btn--secondary"
                onClick={() => setForm({ mode: "observation", following: false })}
                disabled={disabled}
              >
                Editar observação
              </button>
              <button
                type="button"
                className="ds-btn ds-btn--danger-soft"
                onClick={handleDelete}
                disabled={disabled}
              >
                Excluir atendimento
              </button>
            </>
          )}

          {status === "COMPLETED" && (
            <>
              {pending && (
                <button
                  type="button"
                  className="ds-btn ds-btn--primary"
                  onClick={handleEvolution}
                  disabled={disabled}
                  aria-label={`Registrar evolução de ${studentName}`}
                >
                  Registrar evolução
                </button>
              )}
              <button
                type="button"
                className="ds-btn ds-btn--secondary"
                onClick={() => setForm({ mode: "observation", following: false })}
                disabled={disabled}
              >
                Editar observação
              </button>
            </>
          )}
        </div>

        {actionError && (
          <p className="ds-field__error apd-error" role="alert">
            {appointmentErrorMessage(actionError)}
          </p>
        )}

        <SeriesScopeDialog
          open={!!scope}
          action={scope === "cancel" ? "cancel" : "edit"}
          followingNote={
            scope === "cancel"
              ? cancelFollowingNote(pendingFromHere(series, appointment), appointment.scheduledAt)
              : undefined
          }
          busy={busy}
          onThis={handleScopeThis}
          onFollowing={handleScopeFollowing}
          onBack={() => setScope(null)}
        />

        <AppointmentFormModal
          open={!!form}
          mode={form ? form.mode : "edit"}
          appointment={appointment}
          following={form ? form.following : false}
          students={[]}
          ownAppointmentIds={ownIds}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            load(true);
          }}
          onOpenAppointment={(id) => {
            setForm(null);
            navigate(`/agenda/${id}`);
          }}
        />
      </>
    );
  }

  return (
    <div className="ds-page apd-page">
      <Navbar activePage="agenda" />
      <main className="ds-container ds-container--narrow">
        {header}
        {body}
      </main>
    </div>
  );
}
