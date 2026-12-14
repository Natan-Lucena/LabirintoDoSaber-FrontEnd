import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import MiniCalendar, { toDateKey } from "../../components/ui/MiniCalendar/index.js";
import Avatar from "../../components/ui/Avatar";
import StatusBadge from "../../components/ui/StatusBadge";
import { useToast } from "../../components/ui/Toast";
import { useSession } from "../../auth/SessionProvider";
import { isPatientArchived } from "../../auth/permissions";
import { firstName as getFirstName } from "../../lib/format";
import { CATEGORY_LABELS } from "../../lib/labels";
import { TIME_ZONE, formatDate, formatTime, toDateOnly, todayDateOnly } from "../../lib/dates";
import {
  NO_PHONE_MESSAGE,
  OPEN_FAILED_MESSAGE,
  appointmentReminderMessage,
  buildWhatsAppUrl,
  openWhatsApp,
  whatsappNumber,
} from "../../lib/whatsapp";
import PlanSuggestionsCard from "../../features/plans/PlanSuggestionsCard";
import PendingItemsCard from "../../features/patients/PendingItemsCard";
import {
  fetchAllStudents,
  fetchAppointments,
  fetchNotebooks,
  fetchPendingEvolutions,
  fetchStudentSessions,
  fetchTasks,
} from "./homeApi";
import iconCaderno from "../../assets/images/caderneta.png";

// Old appointments have no duration: the backend treats them as 50 min (gap-e1-3 §2.3).
const DEFAULT_DURATION_MIN = 50;
// Keep the dashboard calm: the full day lives in the agenda.
const MAX_TODAY = 5;

const longDateFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
});

function hasEnded(appointment, now) {
  const minutes = Number(appointment.durationMinutes) || DEFAULT_DURATION_MIN;
  return new Date(appointment.scheduledAt).getTime() + minutes * 60000 <= now.getTime();
}

const isOpen = (a) => a.status !== "COMPLETED" && a.status !== "CANCELLED";

/* ---------- icons (decorative, 18px) ---------- */
const Svg = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);
const ClockIcon = () => (<Svg><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></Svg>);
const CalendarIcon = () => (<Svg><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></Svg>);
const PlayIcon = () => (<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><polygon points="6 3 20 12 6 21 6 3" /></svg>);
const ClipboardIcon = () => (<Svg><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M9 12h6M9 16h4" /></Svg>);
const ChartIcon = () => (<Svg><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></Svg>);
const NoteIcon = () => (<Svg><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></Svg>);
const PlusCalendarIcon = () => (<Svg><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="12" y1="12" x2="12" y2="18" /><line x1="9" y1="15" x2="15" y2="15" /></Svg>);
const ChatIcon = () => (<Svg><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z" /></Svg>);

const QUICK_ACTIONS = [
  { to: "/planos/novo", label: "Criar plano", hint: "PDI ou plano de sessão com IA", Icon: ClipboardIcon },
  { to: "/evolucao", label: "Registrar evolução", hint: "Sessões aguardando registro", Icon: NoteIcon },
  { to: "/avaliacoes", label: "Aplicar escala", hint: "Avaliações e escalas", Icon: ChartIcon },
  { to: "/agenda", state: { openNew: true }, label: "Novo agendamento", hint: "Marcar um atendimento", Icon: PlusCalendarIcon },
];

function Home() {
  const navigate = useNavigate();
  const toast = useToast();
  const { me } = useSession();

  const [students, setStudents] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [pendingEvolutions, setPendingEvolutions] = useState([]);
  const [notebooks, setNotebooks] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [agendaError, setAgendaError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(() => new Date());

  // Keep "next appointment" fresh while the page stays open.
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    setIsLoading(true);
    setAgendaError(false);
    const [studentsRes, apptRes, pendingRes, nbRes, tasksRes] = await Promise.allSettled([
      fetchAllStudents(),
      fetchAppointments(),
      fetchPendingEvolutions(),
      fetchNotebooks(),
      fetchTasks(),
    ]);
    const allStudents = studentsRes.status === "fulfilled" ? studentsRes.value : [];
    setStudents(allStudents);
    if (apptRes.status === "fulfilled") setAppointments(apptRes.value);
    else {
      setAppointments([]);
      setAgendaError(true);
    }
    setPendingEvolutions(pendingRes.status === "fulfilled" ? pendingRes.value : []);
    setNotebooks(nbRes.status === "fulfilled" ? nbRes.value : []);
    setTasks(tasksRes.status === "fulfilled" ? tasksRes.value : []);

    // "Últimas sessões realizadas": sessions of the 5 most recent ACTIVE patients.
    const recentStudents = allStudents
      .filter((s) => !isPatientArchived(s))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5);
    const perStudent = await Promise.all(
      recentStudents.map((student) =>
        fetchStudentSessions(student.id)
          .then((list) => list.map((session) => ({ session, student })))
          .catch(() => [])
      )
    );
    setRecentSessions(
      perStudent
        .flat()
        .filter(({ session }) => session.finishedAt)
        .sort((a, b) => new Date(b.session.startedAt) - new Date(a.session.startedAt))
        .slice(0, 3)
        .map(({ session, student }) => {
          const answers = session.answers || [];
          const correct = answers.filter((a) => a.isCorrect).length;
          return {
            session,
            student,
            accuracy: answers.length > 0 ? Math.round((correct / answers.length) * 100) : null,
            durationMin: Math.max(1, Math.round((new Date(session.finishedAt) - new Date(session.startedAt)) / 60000)),
          };
        })
    );
    setIsLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const studentsById = useMemo(() => {
    const map = {};
    students.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [students]);

  const today = todayDateOnly();
  const todayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => toDateOnly(a.scheduledAt) === today)
        .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)),
    [appointments, today]
  );
  const scheduledToday = todayAppointments.filter((a) => a.status !== "CANCELLED");
  const markedDates = useMemo(
    () => new Set(appointments.filter((a) => a.status !== "CANCELLED").map((a) => toDateOnly(a.scheduledAt))),
    [appointments]
  );
  const nextAppointment = todayAppointments.find((a) => isOpen(a) && !hasEnded(a, now));
  const nextStudent = nextAppointment ? studentsById[nextAppointment.studentId] : null;
  const nextArchived = isPatientArchived(nextStudent);

  const pendingByAppointment = useMemo(() => {
    const map = {};
    pendingEvolutions.forEach((p) => {
      if (p && p.appointmentId && !map[p.appointmentId]) map[p.appointmentId] = p;
    });
    return map;
  }, [pendingEvolutions]);

  const firstName = getFirstName(me && me.name) || "Educador";
  const longDate = longDateFmt.format(now);

  const startSession = (appointment, student) =>
    navigate("/Session", {
      state: {
        studentId: appointment.studentId,
        appointmentId: appointment.id,
        ...(student ? { student: { id: student.id, name: student.name, photoUrl: student.photoUrl, age: student.age } } : {}),
      },
    });

  const sendReminder = (appointment, student) => {
    const number = whatsappNumber(student);
    if (!number) {
      toast.info(NO_PHONE_MESSAGE);
      return;
    }
    const url = buildWhatsAppUrl(
      number,
      appointmentReminderMessage({
        guardianName: student.guardianName,
        studentName: student.name,
        scheduledAt: appointment.scheduledAt,
      })
    );
    if (!openWhatsApp(url)) toast.error(OPEN_FAILED_MESSAGE);
  };

  const statusLine = (a) => {
    if (a.status === "COMPLETED") return { text: "Concluído", tone: "success" };
    if (a.status === "CANCELLED") return { text: "Cancelado", tone: "neutral" };
    if (nextAppointment && a.id === nextAppointment.id) return { text: "Próximo atendimento", tone: "brand" };
    if (hasEnded(a, now)) return { text: "Pendente", tone: "warning" };
    return { text: "Agendado", tone: "neutral" };
  };

  // Cadernos são a fonte principal; sem cadernos, mostra atividades avulsas.
  const recentItems =
    notebooks.length > 0
      ? [...notebooks]
          .sort((a, b) => new Date(b.notebook?.createdAt || 0) - new Date(a.notebook?.createdAt || 0))
          .slice(0, 3)
          .map((item) => ({
            id: item.notebook.id,
            title: item.notebook.description || "Caderno sem título",
            description:
              item.taskGroups?.length > 0 ? `${item.taskGroups.length} grupo(s) de atividades` : "Nenhum grupo vinculado",
            tag: CATEGORY_LABELS[item.notebook.category] || "Geral",
            onClick: () => navigate("/NotebookDetails", { state: { notebookId: item.notebook.id } }),
          }))
      : [...tasks]
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
          .slice(0, 3)
          .map((task) => ({
            id: task.id,
            title: task.prompt || "Atividade sem título",
            description: "Atividade individual",
            tag: CATEGORY_LABELS[task.category] || "Geral",
            onClick: () => navigate("/activityDetails", { state: { activityId: task.id } }),
          }));

  return (
    <div className="ds-page home-page">
      <Navbar activePage="dashboard" />

      <main className="ds-container home-content">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Olá, {firstName}</h1>
            <p className="ds-page-header__subtitle home-date">{longDate}</p>
          </div>
        </header>

        {/* Row 1: next appointment + today's count */}
        <div className="home-hero">
          <section className="home-banner" aria-labelledby="home-next-label">
            <div className="home-banner-text">
              <p id="home-next-label" className="home-banner-overline">
                <span className="home-live-dot" aria-hidden="true" /> Próximo atendimento
              </p>
              {isLoading ? (
                <span className="ds-skeleton ds-skeleton--title home-banner-skeleton" />
              ) : nextAppointment ? (
                <div className="home-next">
                  <Avatar src={nextStudent?.photoUrl} name={nextStudent?.name || "Paciente"} size={48} alt="" />
                  <div className="home-next-text">
                    <h2 className="home-next-name">{nextStudent?.name || "Paciente não encontrado"}</h2>
                    <p className="home-next-meta">
                      {formatTime(nextAppointment.scheduledAt)}
                      {nextAppointment.type ? ` · ${nextAppointment.type}` : ""}
                      {nextArchived ? " · Paciente arquivado" : ""}
                    </p>
                  </div>
                </div>
              ) : (
                <h2 className="home-next-name">
                  {agendaError
                    ? "Não foi possível carregar a agenda."
                    : scheduledToday.length > 0
                    ? "Sem mais atendimentos hoje"
                    : "Sem atendimentos hoje"}
                </h2>
              )}
            </div>
            <div className="home-banner-actions">
              {!isLoading && nextAppointment ? (
                <>
                  {nextStudent && (
                    <Link className="ds-btn home-banner-btn home-banner-btn--ghost" to={`/alunos/${nextStudent.id}`}>
                      Ver ficha
                    </Link>
                  )}
                  {!nextArchived && (
                    <button
                      type="button"
                      className="ds-btn home-banner-btn"
                      onClick={() => startSession(nextAppointment, nextStudent)}
                    >
                      <PlayIcon /> Iniciar sessão
                    </button>
                  )}
                </>
              ) : (
                <>
                  <Link className="ds-btn home-banner-btn home-banner-btn--ghost" to="/agenda">
                    Ver agenda
                  </Link>
                  <button type="button" className="ds-btn home-banner-btn" onClick={() => navigate("/Session")}>
                    <PlayIcon /> Iniciar sessão
                  </button>
                </>
              )}
            </div>
          </section>

          <div className="home-card home-sessions-today">
            <div>
              <p className="home-sessions-today-label">Atendimentos hoje</p>
              <p className="home-sessions-today-count">{isLoading ? "–" : scheduledToday.length}</p>
            </div>
            <span className="home-sessions-today-icon" aria-hidden="true">
              <CalendarIcon />
            </span>
          </div>
        </div>

        {/* Row 2: what needs attention (both seams hide themselves when empty) */}
        <div className="home-insights">
          <PlanSuggestionsCard />
          <PendingItemsCard limit={3} />
        </div>

        {/* Row 3: quick access */}
        <section className="home-quick" aria-labelledby="home-quick-title">
          <h2 id="home-quick-title" className="home-section-title">Acesso rápido</h2>
          <ul className="home-quick-grid">
            {QUICK_ACTIONS.map(({ to, state, label, hint, Icon }) => (
              <li key={label}>
                <Link className="home-quick-tile" to={to} state={state}>
                  <span className="home-quick-icon"><Icon /></span>
                  <span className="home-quick-text">
                    <span className="home-quick-label">{label}</span>
                    <span className="home-quick-hint">{hint}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Row 4: today's agenda + calendar */}
        <div className="home-agenda-row">
          <section className="home-card home-schedule-card" aria-labelledby="home-today-title">
            <div className="home-schedule-header">
              <div>
                <h2 id="home-today-title" className="home-schedule-date">Agenda de hoje</h2>
                <p className="home-schedule-weekday">{formatDate(today)}</p>
              </div>
              <Link className="home-schedule-link" to="/agenda">
                <CalendarIcon /> Ver agenda completa
              </Link>
            </div>

            <ul className="home-schedule-list">
              {isLoading ? (
                [1, 2].map((i) => (
                  <li className="home-schedule-item" key={i}>
                    <div className="ds-skeleton ds-skeleton--circle home-skeleton-avatar" />
                    <div className="home-schedule-info">
                      <div className="ds-skeleton ds-skeleton--text home-skeleton-w55" />
                      <div className="ds-skeleton ds-skeleton--text home-skeleton-w35" />
                    </div>
                  </li>
                ))
              ) : agendaError ? (
                <li className="home-schedule-message" role="alert">
                  <span>Não foi possível carregar a agenda.</span>
                  <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => setReloadKey((k) => k + 1)}>
                    Tentar de novo
                  </button>
                </li>
              ) : todayAppointments.length === 0 ? (
                <li className="home-empty-text">Nenhum atendimento agendado para hoje.</li>
              ) : (
                todayAppointments.slice(0, MAX_TODAY).map((appointment) => {
                  const student = studentsById[appointment.studentId];
                  const name = student?.name || "Paciente";
                  const archived = isPatientArchived(student);
                  const status = statusLine(appointment);
                  const pending = appointment.status === "COMPLETED" ? pendingByAppointment[appointment.id] : null;
                  const canRemind = appointment.status === "PENDING" && !!student && !archived;
                  const hasPhone = canRemind && !!whatsappNumber(student);
                  return (
                    <li
                      key={appointment.id}
                      className={`home-schedule-item home-schedule-item--${status.tone}${
                        appointment.status === "CANCELLED" ? " is-cancelled" : ""
                      }`}
                    >
                      <Link className="home-schedule-main" to={`/agenda/${appointment.id}`}>
                        <Avatar src={student?.photoUrl} name={name} size={44} className="home-schedule-avatar" alt="" />
                        <span className="home-schedule-info">
                          <span className="home-schedule-name">{name}</span>
                          <span className="home-schedule-meta">
                            <ClockIcon /> {formatTime(appointment.scheduledAt)}
                            {appointment.type ? ` · ${appointment.type}` : ""}
                          </span>
                          <span className="home-schedule-status">
                            <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
                            {archived && <span className="home-schedule-archived">Paciente arquivado</span>}
                          </span>
                        </span>
                      </Link>
                      {pending ? (
                        <button
                          type="button"
                          className="ds-btn ds-btn--solid ds-btn--sm home-schedule-action"
                          aria-label={`Registrar evolução de ${name}`}
                          onClick={() =>
                            navigate(`/evolucao/sessao/${pending.sessionId}`, {
                              state: { studentId: appointment.studentId, studentName: student?.name, from: "home" },
                            })
                          }
                        >
                          Registrar evolução
                        </button>
                      ) : canRemind ? (
                        <button
                          type="button"
                          className="ds-btn ds-btn--secondary ds-btn--sm home-schedule-action"
                          aria-label={hasPhone ? `Enviar lembrete pelo WhatsApp para ${name}` : `${NO_PHONE_MESSAGE}: ${name}`}
                          title={hasPhone ? undefined : NO_PHONE_MESSAGE}
                          disabled={!hasPhone}
                          onClick={() => sendReminder(appointment, student)}
                        >
                          <ChatIcon /> <span className="home-action-label">Lembrete</span>
                        </button>
                      ) : null}
                    </li>
                  );
                })
              )}
            </ul>
            {!isLoading && !agendaError && todayAppointments.length > MAX_TODAY && (
              <Link className="home-see-all home-schedule-more" to={`/agenda?date=${today}`}>
                Ver mais {todayAppointments.length - MAX_TODAY} na agenda →
              </Link>
            )}
          </section>

          <section className="home-card home-agenda-card" aria-labelledby="home-calendar-title">
            <div className="home-agenda-header">
              <h2 id="home-calendar-title">Agenda</h2>
              <button
                type="button"
                className="home-agenda-add-btn"
                aria-label="Novo agendamento"
                title="Novo agendamento"
                onClick={() => navigate("/agenda", { state: { openNew: true } })}
              >
                +
              </button>
            </div>
            <MiniCalendar
              selectedDate={null}
              markedDates={markedDates}
              onSelectDate={(date) => navigate(`/agenda?date=${toDateKey(date)}`)}
            />
          </section>
        </div>

        {/* Row 5: recent activities + last sessions */}
        <div className="home-bottom-row">
          <section className="home-card home-activities-card" aria-labelledby="home-activities-title">
            <div className="home-card-header">
              <h2 id="home-activities-title">Atividades recentes</h2>
              <Link className="home-see-all" to="/activitiesMain">Ver todas →</Link>
            </div>
            <div className="home-activities-grid">
              {isLoading ? (
                [1, 2, 3].map((i) => <div className="ds-skeleton ds-skeleton--card home-activity-skeleton" key={i} />)
              ) : recentItems.length === 0 ? (
                <p className="home-empty-text">Nenhuma atividade encontrada. Crie cadernos e atividades na aba Atividades.</p>
              ) : (
                recentItems.map((item, index) => (
                  <button
                    type="button"
                    className={`home-activity-mini-card home-activity-mini-card--${index % 3}`}
                    key={item.id}
                    onClick={item.onClick}
                  >
                    <span className="home-activity-icon-box">
                      <img src={iconCaderno} alt="" />
                    </span>
                    <span className="home-activity-body">
                      <span className="home-activity-title">{item.title}</span>
                      <span className="home-activity-desc">{item.description}</span>
                      <span className="home-activity-tags">
                        <span className="home-activity-tag">{item.tag}</span>
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="home-card home-last-sessions-card" aria-labelledby="home-sessions-title">
            <div className="home-card-header">
              <h2 id="home-sessions-title">Últimas sessões realizadas</h2>
              <Link className="home-see-all" to="/MainReport">Ver todas →</Link>
            </div>
            <div className="home-last-sessions-list">
              {isLoading ? (
                [1, 2, 3].map((i) => (
                  <div className="home-last-session-item" key={i}>
                    <div className="ds-skeleton ds-skeleton--circle home-skeleton-avatar home-last-session-avatar" />
                    <div className="home-last-session-info">
                      <div className="ds-skeleton ds-skeleton--text home-skeleton-w55" />
                      <div className="ds-skeleton ds-skeleton--text home-skeleton-w70" />
                    </div>
                  </div>
                ))
              ) : recentSessions.length === 0 ? (
                <p className="home-empty-text">Nenhuma sessão realizada ainda.</p>
              ) : (
                recentSessions.map(({ session, student, accuracy, durationMin }) => (
                  <button
                    type="button"
                    className="home-last-session-item"
                    key={session.id || session.sessionId}
                    onClick={() => navigate("/ReportSession", { state: { sessionId: session.sessionId || session.id } })}
                  >
                    <Avatar src={student.photoUrl} name={student.name} size={44} className="home-last-session-avatar" alt="" />
                    <div className="home-last-session-info">
                      <span className="home-last-session-name">{student.name}</span>
                      <div className="home-last-session-meta">
                        <span>
                          <CalendarIcon />
                          {formatDate(session.startedAt)}
                        </span>
                        <span>
                          <ClockIcon />
                          {formatTime(session.startedAt)} • {durationMin} min
                        </span>
                      </div>
                      <span className="ds-badge home-last-session-tag">{session.name || session.sessionName || "Sessão"}</span>
                    </div>
                    <div className="home-last-session-score">
                      <span className="home-score-label">Taxa de acerto</span>
                      <span className="home-score-value">{accuracy !== null ? `${accuracy}%` : "—"}</span>
                    </div>
                    <span className="home-last-session-chevron" aria-hidden="true">›</span>
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default Home;
