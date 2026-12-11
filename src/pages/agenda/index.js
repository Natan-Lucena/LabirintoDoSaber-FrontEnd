import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import MiniCalendar, { toDateKey } from "../../components/ui/MiniCalendar/index.js";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import Avatar from "../../components/ui/Avatar";
import StatusBadge from "../../components/ui/StatusBadge";
import { useToast } from "../../components/ui/Toast";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import AppointmentFormModal from "../../features/agenda/AppointmentFormModal";
import {
  listAppointments,
  listPendingEvolutions,
  listStudentsForAgenda,
} from "../../api/appointments";
import {
  evolutionTarget,
  pendingByAppointment,
  reminderUrl,
  sessionStartTarget,
} from "../../features/agenda/navigation";
import { NO_PHONE_MESSAGE } from "../../features/agenda/errors";
import { openWhatsApp } from "../../lib/whatsapp";
import { formatTime, isDateOnly, toDateOnly, todayDateOnly, weekdayName } from "../../lib/dates";

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function dayToLocalDate(day) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function initialDay(location, search) {
  const q = new URLSearchParams(search).get("date");
  if (isDateOnly(q)) return q;
  const st = location.state || {};
  if (isDateOnly(st.date)) return st.date;
  if (st.selectedDate) {
    const d = toDateOnly(new Date(st.selectedDate));
    if (isDateOnly(d)) return d;
  }
  return todayDateOnly();
}

function dayLabel(day) {
  const [, m, d] = day.split("-").map(Number);
  return `${weekdayName(day)}, ${String(d).padStart(2, "0")} de ${MONTHS[m - 1]}`;
}

const WhatsAppIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.7-5.2A8.5 8.5 0 1 1 21 11.5z" />
    <path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-.9.9a4 4 0 0 1-2-2l.9-.9-1-2L9 8.5z" />
  </svg>
);

const RepeatIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <polyline points="17 1 21 5 17 9" />
    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <polyline points="7 23 3 19 7 15" />
    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
  </svg>
);

const CalendarIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
);

function AgendaPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlDate = searchParams.get("date");

  const [appointments, setAppointments] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedDay, setSelectedDay] = useState(() => initialDay(location, location.search));
  const [modal, setModal] = useState(() =>
    location.state?.openNew
      ? {
          prefill: {
            studentId: location.state.studentId || undefined,
            date:
              (isDateOnly(location.state.date) && location.state.date) ||
              initialDay(location, location.search),
          },
        }
      : null
  );
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Consume the openNew router state so a reload does not reopen the modal.
  useEffect(() => {
    if (location.state?.openNew) {
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Deep link changes while the page is already open.
  useEffect(() => {
    if (isDateOnly(urlDate)) setSelectedDay(urlDate);
  }, [urlDate]);

  const load = useCallback(async () => {
    const [apptRes, studentsRes, pendingRes] = await Promise.allSettled([
      listAppointments(),
      listStudentsForAgenda("ALL"),
      listPendingEvolutions(),
    ]);
    if (!mounted.current) return;
    if (apptRes.status === "fulfilled" && studentsRes.status === "fulfilled") {
      setAppointments(Array.isArray(apptRes.value) ? apptRes.value : []);
      setAllStudents(Array.isArray(studentsRes.value) ? studentsRes.value : []);
      setPending(
        pendingRes.status === "fulfilled" && Array.isArray(pendingRes.value)
          ? pendingRes.value
          : []
      );
      setFailed(false);
    } else {
      setFailed(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const reload = () => {
    setLoading(true);
    load();
  };

  const studentsById = useMemo(() => {
    const map = new Map();
    allStudents.forEach((s) => map.set(s.id, s));
    return map;
  }, [allStudents]);

  const activeStudents = useMemo(
    () => allStudents.filter((s) => s.status !== "ARCHIVED"),
    [allStudents]
  );
  const ownAppointmentIds = useMemo(() => new Set(appointments.map((a) => a.id)), [appointments]);
  const pendingMap = useMemo(() => pendingByAppointment(pending), [pending]);

  const markedDates = useMemo(
    () =>
      new Set(
        appointments.filter((a) => a.status !== "CANCELLED").map((a) => toDateOnly(a.scheduledAt))
      ),
    [appointments]
  );

  const dayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => toDateOnly(a.scheduledAt) === selectedDay)
        .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)),
    [appointments, selectedDay]
  );
  const activeDay = dayAppointments.filter((a) => a.status !== "CANCELLED");
  const count = activeDay.length;

  const isToday = selectedDay === todayDateOnly();
  const currentId = useMemo(() => {
    if (!isToday) return null;
    const now = Date.now();
    const cur = dayAppointments.find(
      (a) =>
        a.status === "PENDING" &&
        new Date(a.scheduledAt).getTime() + (a.durationMinutes || 0) * 60000 > now
    );
    return cur ? cur.id : null;
  }, [dayAppointments, isToday]);

  const selectDay = (day) => {
    setSelectedDay(day);
    setSearchParams({ date: day }, { replace: true });
  };

  const openCreate = (extra) => setModal({ prefill: { date: selectedDay, ...extra } });

  const handleSaved = (info) => {
    setModal(null);
    const first =
      info?.kind === "series" ? info.result?.created?.[0] : info?.appointment;
    if (first?.scheduledAt) {
      const day = toDateOnly(first.scheduledAt);
      if (day && day !== selectedDay) selectDay(day);
    }
    load();
  };

  const remind = (appointment, student) => {
    const url = reminderUrl(appointment, student);
    if (!url) {
      toast.info(NO_PHONE_MESSAGE);
      return;
    }
    if (!openWhatsApp(url)) toast.error("Não foi possível abrir o WhatsApp");
  };

  const renderItem = (appointment) => {
    const student = studentsById.get(appointment.studentId);
    const name = student?.name || "Aluno não encontrado";
    const archived = student?.status === "ARCHIVED";
    const completed = appointment.status === "COMPLETED";
    const cancelled = appointment.status === "CANCELLED";
    const isPending = appointment.status === "PENDING";
    const time = formatTime(appointment.scheduledAt);
    const details = [
      appointment.durationMinutes ? `${appointment.durationMinutes} min` : "",
      appointment.type || "",
    ]
      .filter(Boolean)
      .join(" · ");
    const isCurrent = appointment.id === currentId;
    const pend = completed ? pendingMap.get(appointment.id) : null;
    const hasPhone = !!reminderUrl(appointment, student);
    const label = `${time}, ${name}, ${details}${appointment.seriesId ? ", repete" : ""}${
      completed ? ", Concluído" : cancelled ? ", Cancelado" : ""
    }`;
    const hasActions = isPending || !!pend;

    return (
      <li key={appointment.id} className="agenda-list__li">
        <div
          className={`ds-card agenda-item${cancelled ? " agenda-item--cancelled" : ""}${
            isCurrent ? " agenda-item--current" : ""
          }`}
          aria-current={isCurrent ? "true" : undefined}
        >
          <Link to={`/agenda/${appointment.id}`} className="agenda-item__main" aria-label={label}>
            <span className="agenda-item__time">{time}</span>
            <Avatar src={student?.photoUrl} name={name} size={44} alt="" />
            <span className="agenda-item__info">
              <span className="agenda-item__name">{name}</span>
              <span className="agenda-item__details">{details}</span>
              {(appointment.seriesId || archived) && (
                <span className="agenda-item__meta">
                  {appointment.seriesId && (
                    <span className="agenda-item__repeat">
                      <RepeatIcon /> Repete
                    </span>
                  )}
                  {archived && <span>Aluno arquivado</span>}
                </span>
              )}
            </span>
            {completed && (
              <StatusBadge tone="success" className="agenda-item__badge">Concluído</StatusBadge>
            )}
            {cancelled && (
              <StatusBadge tone="neutral" className="agenda-item__badge">Cancelado</StatusBadge>
            )}
          </Link>

          {hasActions && (
            <div className="agenda-item__actions">
              {isPending && !archived && (
                <button
                  type="button"
                  className={`ds-btn ${isCurrent ? "ds-btn--primary" : "ds-btn--secondary"} ds-btn--sm`}
                  onClick={() => {
                    const t = sessionStartTarget(appointment, student);
                    navigate(t.to, t.options);
                  }}
                >
                  Iniciar sessão
                </button>
              )}
              {isPending && (
                <button
                  type="button"
                  className="ds-btn ds-btn--secondary ds-btn--icon ds-btn--sm"
                  aria-label="Enviar lembrete pelo WhatsApp"
                  aria-disabled={hasPhone ? undefined : "true"}
                  title={hasPhone ? undefined : NO_PHONE_MESSAGE}
                  onClick={() => remind(appointment, student)}
                >
                  <WhatsAppIcon />
                </button>
              )}
              {pend && (
                <button
                  type="button"
                  className="ds-btn ds-btn--secondary ds-btn--sm"
                  aria-label={`Registrar evolução de ${name}`}
                  onClick={() => {
                    const t = evolutionTarget(pend, appointment);
                    navigate(t.to, t.options);
                  }}
                >
                  Registrar evolução
                </button>
              )}
            </div>
          )}
        </div>
      </li>
    );
  };

  let listBody;
  if (loading) {
    listBody = (
      <div className="ds-card">
        <LoadingState message="Carregando agenda..." />
      </div>
    );
  } else if (failed) {
    listBody = (
      <div className="ds-card">
        <ErrorState
          title="Não foi possível carregar a agenda."
          message="Verifique sua conexão e tente novamente."
          retryLabel="Tentar de novo"
          onRetry={reload}
        />
      </div>
    );
  } else if (dayAppointments.length === 0) {
    listBody = (
      <div className="ds-card">
        <EmptyState
          icon={<CalendarIcon />}
          title="Nenhum atendimento neste dia"
          actions={
            <button type="button" className="ds-btn ds-btn--primary" onClick={() => openCreate()}>
              Novo atendimento
            </button>
          }
        />
      </div>
    );
  } else {
    listBody = <ul className="agenda-list">{dayAppointments.map(renderItem)}</ul>;
  }

  const first = activeDay[0];
  const last = activeDay[activeDay.length - 1];

  return (
    <div className="ds-page agenda-page">
      <Navbar activePage="agenda" />

      <main className="ds-container agenda-content">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <Link to="/home" className="ds-back-link">
              <BackChevronIcon />
              <span>Voltar</span>
            </Link>
            <h1 className="ds-page-header__title">Agenda de atendimentos</h1>
          </div>
          <div className="ds-page-header__actions">
            <button type="button" className="ds-btn ds-btn--primary" onClick={() => openCreate()}>
              + Novo atendimento
            </button>
          </div>
        </header>

        <div className="agenda-layout">
          <div className="ds-card agenda-calendar-card">
            <MiniCalendar
              selectedDate={dayToLocalDate(selectedDay)}
              onSelectDate={(date) => selectDay(toDateKey(date))}
              markedDates={markedDates}
              weekStartsOn={1}
              selectOnMonthChange
            />
          </div>

          <section className="agenda-main" aria-label="Atendimentos do dia">
            <div className="ds-card agenda-day-header">
              <h2 className="agenda-day-title">{isToday ? "Hoje" : dayLabel(selectedDay)}</h2>
              <p className="agenda-day-subtitle">
                {count} {count === 1 ? "atendimento" : "atendimentos"}
              </p>
            </div>
            {listBody}
          </section>

          <div className="ds-card agenda-summary-card">
            <h2 className="agenda-summary-title">Resumo do dia</h2>
            <div className="agenda-summary-row">
              <span>Total</span>
              <strong className="agenda-summary-total">{count}</strong>
            </div>
            {count > 0 && (
              <>
                <div className="agenda-summary-row">
                  <span>Primeiro atendimento</span>
                  <strong>{formatTime(first.scheduledAt)}</strong>
                </div>
                <div className="agenda-summary-row">
                  <span>Último atendimento</span>
                  <strong>{formatTime(last.scheduledAt)}</strong>
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {modal && (
        <AppointmentFormModal
          open
          mode="create"
          students={activeStudents}
          prefill={modal.prefill}
          ownAppointmentIds={ownAppointmentIds}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
          onOpenAppointment={(id) => navigate(`/agenda/${id}`)}
        />
      )}
    </div>
  );
}

export default AgendaPage;
