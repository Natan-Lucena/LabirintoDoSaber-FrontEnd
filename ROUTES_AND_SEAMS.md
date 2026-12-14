# Routes and seams — the F1–F8 contract

Written by F0 Foundation. This is what the feature fronts follow. Plan: `PARITY_PLAN.md` (scratchpad). Specs: `gap-e1-3.md`, `gap-e4.md`, `gap-e5.md`.

Rules:
- **`src/App.js` is F0's.** Every route below is already registered and points at a stub. Owners replace the stub FILE (keep the file path and the default export). Do not edit `App.js`. If you need a route that is missing, report it to the orchestrator.
- Stubs are marked `// STUB created by F0 Foundation. Owner: Fx.` on line 1.
- New routes take ids as **URL params** (they survive a reload). Optional inputs go in the **query string** (`?studentId=`) when they are safe to show in a URL, otherwise in **router state**. Never put invite codes, passwords, reset codes or clinical text in a URL or in `console.log`.
- React Router matches paths **case-insensitively** (`/sessionInit` reaches `/SessionInit`). Use the spelling written here.
- Static segments beat params (`/planos/novo` wins over `/planos/:planId`), so the order in `App.js` does not matter.

---

## 1. Shared building blocks (F0)

| What | Import | Notes |
|---|---|---|
| API client | `import api, { getApiError, messageFor, isRetryable, AI_TIMEOUT_MS, UPLOAD_TIMEOUT_MS } from "../../api/client"` | Bearer from `localStorage.authToken` on every request. Default timeout 20 s; AI calls pass `{ timeout: AI_TIMEOUT_MS }` (90 s) and are **never retried automatically**; uploads `{ timeout: UPLOAD_TIMEOUT_MS }`. Public calls: `{ skipAuth: true }`. To handle a 401 yourself: `{ skipAuthRedirect: true }`. |
| Errors | `getApiError(err)` → `{ status, code, message, fieldErrors, data, isNetwork, isTimeout, isCanceled, isValidation }` | `code` = backend body `message` verbatim (`"UNAUTHORIZED"`, `"Bad Request"`…), or `NETWORK` / `TIMEOUT` / `CANCELED`. `message` = Portuguese from the shared table. `fieldErrors` = `{ [field]: message }` (field is the first path segment). `data` = raw body: read 409 extras here (`conflictingAppointmentId`, `count`, `evolutionId`, `activePlanId`, `resultId`). |
| Screen copy | `messageFor(err, { CODE: "...", 403: "...", network: "...", timeout: "...", default: "..." })` | Precedence: `fallbacks[code]` > `fallbacks[status]` > `fallbacks.network/timeout` > shared table (`src/api/errors.js` `ERROR_MESSAGES`) > generic. Not in the table on purpose (map per screen): `SESSION_NOT_FOUND`, `SESSION_NOT_FINISHED`, `STUDENT_NOT_FOUND`, `RESPONSE_NOT_FOUND`, `HAS_FUTURE_APPOINTMENTS`. Invite pages must override `TOO_MANY_REQUESTS` (the table text is the password-code one). |
| 401 | automatic | Any 401 from a call that carried a token (except `POST /educator/sign-in`) → storage cleared → `navigate("/", { replace: true, state: { authNotice: "SESSION_EXPIRED" } })`. Installed on the shared client **and** on the global `axios` used by legacy pages. |
| Session | `import { useSession } from "../../auth/SessionProvider"` | `{ me, clinic, role, permissions, userId, token, isAuthenticated, loading, error, refresh, logout, signIn }`. `me` = `GET /educator/me` (loaded once per login; `refresh()` re-reads it — call it after profile edits, team create/join/leave, any 403 `FORBIDDEN_ROLE`). `logout({ notice? })` clears storage + axios header and goes to `/`. `signIn(token)` stores `authToken` + `userId` exactly like the legacy Login (use it for invite auto sign-in and for the new JWT returned by change-password). |
| Permissions | `import { permissionsFor, isPatientOwner, isPatientArchived, patientPermissions, canJoinOrCreateTeam, roleLabel, professionAndRole, ROLE_LABELS } from "../../auth/permissions"` | gap-e5 §4, verbatim. `patientPermissions(student, me.clinic)` → `{ isOwner, isShared, isArchived, canRead, canCreateRecords, canEditRecord, canManageDocuments, canShare, canArchive, canTransfer }`. |
| Gating | `import Can from "../../auth/Can"` | `<Can do="canInvite">…</Can>` (clinic axis) or `<Can do="canEditRecord" student={student} fallback={…}>…</Can>` (patient axis). |
| Login notices | `import { useAuthNotice, AUTH_NOTICES } from "../../auth/notices"` | Keys: `SESSION_EXPIRED`, `PASSWORD_RESET`, `ACCOUNT_CREATED`, `INVITE_EXISTING_ACCOUNT`. Send with `navigate("/", { state: { authNotice: KEY } })`. **F1 renders it on Login** (`useAuthNotice()` → `{ key, message }` or null). |
| Guard | `RequireAuth` (in `App.js`) | No token → `/` with `state.from` (`"/path?query"`); Login may send the user back there. Expired JWT → session-expired flow. |
| UI | `src/components/ui/{Toast,ConfirmDialog,Modal,Tabs,StatusBadge,Avatar,StateBlocks}` | See `DESIGN_SYSTEM.md` §10. `useToast()` and `useConfirm()` providers are mounted in `App.js`. No `window.alert` / `window.confirm` in new code. |
| Dates | `src/lib/dates.js` | São Paulo: `todayDateOnly`, `toDateOnly`, `addDaysDateOnly`, `diffDaysDateOnly`, `startOfDayISO`, `endOfDayISO`, `combineDateTimeISO`, `formatDate` (DD/MM/AAAA, no TZ shift for date-only), `formatDateShort`, `formatTime`, `formatDateTime`, `weekdayName`, `weekdayShortName`, `weekdayPreposition`, `formatDurationMs` (null → "—"), `formatDurationSeconds`. |
| Labels | `src/lib/labels.js` | `CATEGORY_LABELS`, `TASK_TYPE_LABELS`, `GOAL_STATUS_LABELS`, `PLAN_STATUS_LABELS`, `APPOINTMENT_STATUS_LABELS`, `APPOINTMENT_STATUS_TONES`, `labelFrom`. |
| Text | `src/lib/format.js` | `firstName`, `plural`, `formatPercent` (fraction → "73%"), `capCount` ("99+"). |
| WhatsApp | `src/lib/whatsapp.js` | gap-e1-3 §2.4: `whatsappNumber(student)`, `buildWhatsAppUrl`, `appointmentReminderMessage`, `contactMessage`, `openWhatsApp`, `NO_PHONE_MESSAGE`, `OPEN_FAILED_MESSAGE`. Used by F2, F3, F6. |
| Print / share | `src/lib/share.js` + `global.css` §6 | `printPage()`, `shareText({ title, text, files? })` → `"shared" \| "copied" \| "cancelled"`, `copyToClipboard`, `downloadBlob`. Print hides NavBar, tab bar, action bars, toasts, dialogs, back links, header actions and `.ds-no-print`; `.ds-print-only` shows only on paper. |

**Endpoint modules.** Each front writes its own module and imports only `api` from the client. Names are reserved so two fronts never create the same file:

| Front | Module(s) |
|---|---|
| F0 | `src/api/client.js`, `src/api/errors.js`, `src/api/educator.js` (`getMe`) |
| F1 | `src/api/account.js` (forgot/verify/reset, change-password, update-educator, profile photo, register), `src/api/clinic.js` (team, invites, preview, accept), `src/api/help.js`, `src/api/notificationPreferences.js` |
| F2 | `src/api/students.js` (list/status/overview/shares/archive/update) |
| F3 | `src/api/appointments.js` (appointments + series) |
| F4 | `src/api/tasks.js` (catalog, skills, recommended, task by id, duplicate, create/update, upload-media), `src/api/content.js` (notebooks, groups) |
| F5 | `src/api/sessions.js` (start/answer/activity-result/finish/report/by student) |
| F6 | `src/api/plans.js` |
| F7 | `src/api/evolution.js`, `src/api/anamnese.js` (templates, responses, summary) |
| F8 | `src/api/scales.js`, `src/api/reports.js` (`/report` + legacy analysis), `src/api/notifications.js` |

You may import another front's module only for functions it has already published; until then call `api` directly in your own module.

---

## 2. Route table

`Owner` = the front that owns the page file. `Guard`: P = public, A = authenticated (`RequireAuth`). `activePage` = the NavBar prop the page must pass.

### 2.1 Existing routes (unchanged pages, now behind the guard except the auth screens)

| Route | Guard | Owner | Page | Expected input today |
|---|---|---|---|---|
| `/` | P | F1 | `src/pages/Login` | new: `state.authNotice` (render via `useAuthNotice`), `state.from` (optional redirect target after login) |
| `/register` | P | F1 | `src/pages/Register` | — |
| `/forgotPassword` | P | F1 | `src/pages/forgotPassword` | — (spec A1: becomes the single 3-step flow) |
| `/resetPassword` | P | F1 | `src/pages/resetPassword` | `state: { email, code }` today; spec A1 says remove this hop (code in memory only) |
| `/home` | A | F6 | `src/pages/Home` | — |
| `/alunos` | A | F2 | `src/pages/patients` | `state.studentUpdated?` |
| `/alunosDetails` | A | F2 | `src/pages/patientsDetails` | `state: { studentId, openTab? }` (`openTab`: `"progresso"` default, `"anamnese"`…) |
| `/alunos/:studentId` | A | F2 | `src/pages/patientsDetails` | **new alias** (the page already reads `useParams().studentId`); `state.openTab?`. Prefer this form for new links. |
| `/EditStudent` | A | F2 | `src/pages/EditStudent` | `state: { studentId }` (or `id`) |
| `/agenda` | A | F3 | `src/pages/agenda` | `state: { selectedDate?, openNew? }`; new (F3 implements): `?date=YYYY-MM-DD` preselects a day (notification target `AGENDA_DAY`), `state: { openNew: true, studentId?, date? }` prefill |
| `/activitiesMain` | A | F4 | `src/pages/mainActivities` | new (F4 implements): `?studentId=` patient context for recommendations; `?source=LIBRARY` "Ver todas" list |
| `/activityDetails` | A | F4 | `src/pages/ActivityDetails` | `state: { activityId }` |
| `/CreateNewActivitie` | A | F4 | `src/pages/CreateNewActivitie` | — |
| `/GroupActivities` | A | F4 | `src/pages/createTaskGroup` | — |
| `/addNotebook` | A | F4 | `src/pages/addNotebook` | — |
| `/ManageActivities`, `/ManageGroup`, `/ManageNotebook` | A | F4 | same-named folders | — |
| `/GroupDetails` | A | F4 | `src/pages/GroupDetails` | `state: { groupId }` |
| `/NotebookDetails` | A | F4 | `src/pages/NotebookDetails` | `state: { notebookId }` |
| `/GroupSelect` | A | F4 | `src/pages/GroupSelect` | `state: { notebookId, currentGroupIds }` |
| `/Session` … `/SessionInit` (7 routes) | A | F5 | `src/pages/session`, `sessionTitle`, `sessionType`, `sessionNotebook`, `sessionGroup`, `sessionActivities`, `sessionInit` | **See `src/pages/session/FLOW_CONTRACT.md`** (today `/Session` reads no state; `/SessionTitle` reads `{ studentId \| patientId }`). |
| `/ReportSession` | A | F5 | `src/pages/ReportSession` | `state: { sessionId }` |
| `/MainReport` | A | F8 | `src/pages/mainReport` | `state.preSelectedStudentId?` (stays next to the new `/relatorios`) |
| `/ReportPacient` | A | F8 | `src/pages/ReportPacient` | `state: { patientId }` |
| `/Profile` | A | F1 | `src/pages/Profile` | — |
| `/anamnese` | A | F7 | `src/pages/anamnese` | — |
| `/anamnese/criar`, `/anamnese/editar` | A | F7 | `src/pages/anamneseForm` | editar: `state: { templateId }` |
| `/anamnese/responder` | A | F7 | `src/pages/anamneseResponder` | `state: { templateId, studentId, responseId? }` |

### 2.2 New routes (stubs in place)

| Route | Guard | Owner | Page file (default export) | Params / query / router state | activePage |
|---|---|---|---|---|---|
| `/recursos` | A | **F0** | `src/pages/resources/index.js` (`ResourcesPage`, implemented) | — | `resources` |
| `/convite` | P | F1 | `src/pages/invite/index.js` (`InvitePage`) | — (code step + preview, gap-e5 §5.2) | none (no NavBar) |
| `/convite/:codigo` | P | F1 | same `InvitePage` | `:codigo` prefill only: validate the format locally, call preview at most once on load, never echo it into the login URL | none |
| `/convite/cadastro` | P | F1 | `src/pages/invite/InviteRegister.js` (`InviteRegisterPage`) | `state: { code, preview: { clinicName, role, expiresAt } }` **required**; without `state.code` redirect to `/convite` | none |
| `/perfil/trocar-senha` | A | F1 | `src/pages/changePassword/index.js` (`ChangePasswordPage`) | — ; on success `signIn(newToken)`, toast "Senha alterada", `navigate(-1)` after ~1.2 s | `profile` |
| `/perfil/entrar-equipe` | A | F1 | `src/pages/joinTeam/index.js` (`JoinTeamPage`) | — ; only meaningful when `!me.clinic`; after accept `refresh()` and go to `/equipe` | `profile` |
| `/perfil/notificacoes` | A | F1 | `src/pages/notificationPreferences/index.js` (`NotificationPreferencesPage`) | — (push preferences, gap-e5 §10.2) | `profile` |
| `/equipe` | A | F1 | `src/pages/team/index.js` (`TeamPage`) | — (no-team state when `GET /clinic/` → 404 `NOT_IN_CLINIC`) | `resources` |
| `/ajuda` | A | F1 | `src/pages/help/index.js` (`HelpPage`) | — | `resources` |
| `/ajuda/:tutorialId` | A | F1 | `src/pages/help/TutorialDetail.js` (`TutorialDetailPage`) | `:tutorialId` (found in `GET /help/tutorials`; unknown → "Tutorial não encontrado") | `resources` |
| `/agenda/:appointmentId` | A | F3 | `src/pages/appointmentDetails/index.js` (`AppointmentDetailsPage`) | `:appointmentId`; conflict link "Ver atendimento" points here | `agenda` |
| `/atividades/:taskId/editar` | A | F4 | `src/pages/editActivity/index.js` (`EditActivityPage`) | `:taskId` (load with `GET /task/:id`; library items are read-only) | `activities` |
| `/atividades/:taskId/imprimir` | A | F4 | `src/pages/printable/index.js` (`PrintablePage`) | `:taskId`; child name stays in component state only | `activities` |
| `/atividades/:taskId/jogar` | A | F4 | `src/pages/playActivity/index.js` (`PlayActivityPage`) | `:taskId`; practice play with `GamePlayer preview` — nothing sent to the API | `activities` |
| `/planos` | A | F6 | `src/pages/plans/index.js` (`PlansPage`) | `?type=PDI\|PE` optional filter | `resources` |
| `/planos/novo` | A | F6 | `src/pages/plans/NewPlan.js` (`NewPlanPage`) | query: `studentId?`, `type?` (`PDI`\|`PE`), `sessionDate?` (YYYY-MM-DD), `appointmentId?`; state: `returnTo?` (string path — after save navigate there instead of the plan detail; used by F7 "Criar PE") | `resources` |
| `/planos/sugestoes` | A | F6 | `src/pages/plans/PlanSuggestions.js` (`PlanSuggestionsPage`) | — | `resources` |
| `/planos/:planId` | A | F6 | `src/pages/plans/PlanDetail.js` (`PlanDetailPage`) | `:planId` (notification target `PLAN`, pending `PLAN_REVIEW_DUE`) | `resources` |
| `/evolucao` | A | F7 | `src/pages/evolution/index.js` (`EvolutionHubPage`) | — (B4 hub) | `resources` |
| `/evolucao/sessao/:sessionId` | A | F7 | `src/pages/evolution/RegisterEvolution.js` (`RegisterEvolutionPage`) | `:sessionId`; state (optional, display hints only — the page loads `GET /session-evolution/context/:sessionId`): `{ studentId?, studentName?, from?: "session" \| "agenda" \| "home" \| "patient" \| "notification" }`. If an evolution already exists → `navigate(`/evolucao/${id}`, { replace: true })` | `resources` |
| `/evolucao/:evolutionId` | A | F7 | `src/pages/evolution/EvolutionDetail.js` (`EvolutionDetailPage`) | `:evolutionId` | `resources` |
| `/evolucao/:evolutionId/editar` | A | F7 | `src/pages/evolution/EditEvolution.js` (`EditEvolutionPage`) | `:evolutionId` | `resources` |
| `/alunos/:studentId/prontuario` | A | F7 | `src/pages/evolution/PatientRecords.js` (`PatientRecordsPage`) | `:studentId` (B3 "Prontuário") | `students` |
| `/alunos/:studentId/anamnese/sintese` | A | F7 | `src/pages/evolution/AnamneseSummary.js` (`AnamneseSummaryPage`) | `:studentId`; `?responseId=` optional (else most recent by `answeredAt`) | `students` |
| `/avaliacoes` | A | F8 | `src/pages/assessments/index.js` (`AssessmentsHubPage`) | `?studentId=` optional filter | `resources` |
| `/avaliacoes/aplicar/:templateId` | A | F8 | `src/pages/assessments/ApplyScale.js` (`ApplyScalePage`) | `:templateId`; query `studentId?`, `applicationId?` (resume draft) | `resources` |
| `/avaliacoes/resultado/:applicationId` | A | F8 | `src/pages/assessments/ScaleResult.js` (`ScaleResultPage`) | `:applicationId` | `resources` |
| `/relatorios` | A | F0 | redirect → `/relatorios/novo` (keeps the query string) | — | — |
| `/relatorios/novo` | A | F8 | `src/pages/reports/NewReport.js` (`NewReportPage`) | `?studentId=` prefill | `reports` |
| `/relatorios/historico` | A | F8 | `src/pages/reports/ReportHistory.js` (`ReportHistoryPage`) | `?studentId=` filter | `reports` |
| `/relatorios/:reportId` | A | F8 | `src/pages/reports/ReportPreview.js` (`ReportPreviewPage`) | `:reportId` | `reports` |
| `/notificacoes` | A | F8 | `src/pages/notifications/index.js` (`NotificationsPage`) | — | `notifications` |
| `*` (any other) | A | F0 | redirect → `/home` (logged out → `/`) | — | — |

### 2.3 Cross-front links (who navigates where)

| From (owner) | To | Call |
|---|---|---|
| Session end (F5) | Register evolution (F7) | `navigate(`/evolucao/sessao/${sessionId}`, { state: { studentId, studentName, from: "session" } })` |
| Agenda / appointment detail, COMPLETED (F3) | Register evolution (F7) | `navigate(`/evolucao/sessao/${sessionId}`, { state: { studentId, from: "agenda" } })` (match `GET /session-evolution/pending` by `appointmentId`) |
| Agenda / Home / appointment detail, PENDING (F3, F6) | Session flow (F5) | per `src/pages/session/FLOW_CONTRACT.md`. Target contract (F5 implements, then updates FLOW_CONTRACT): `navigate("/Session", { state: { studentId, appointmentId, student? } })` |
| Patient detail "Iniciar sessão" (F2) | Session flow (F5) | `navigate("/Session", { state: { studentId, student? } })` (same note) |
| Evolution "Criar PE" (F7) | New plan (F6) | `navigate(`/planos/novo?studentId=${id}&type=PE&sessionDate=${date}`, { state: { returnTo: location.pathname } })` |
| Patient detail (F2) | Prontuário / anamnese summary (F7) | `/alunos/${id}/prontuario`, `/alunos/${id}/anamnese/sintese?responseId=${rid}` |
| Patient detail "Atividades para {nome}" (F2) | Catalog (F4) | `/activitiesMain?studentId=${id}` |
| Patient detail "Nova avaliação" (F2/F8 tab) | Assessments hub (F8) | `/avaliacoes?studentId=${id}` |
| Patient detail "Novo relatório" (F2) | New report (F8) | `/relatorios/novo?studentId=${id}` |
| Pendings / notifications | evolution `/evolucao/sessao/:sessionId` or hub `/evolucao`; plan `/planos/:planId`; scale draft `/avaliacoes/aplicar/:templateId?studentId=&applicationId=`; result `/avaliacoes/resultado/:id`; agenda day `/agenda?date=YYYY-MM-DD`; anamnese `/alunosDetails` with `{ studentId, openTab: "anamnese" }` | — |
| Catalog / detail printable (F4) | Printable (F4) | `/atividades/${taskId}/imprimir` |
| Login "Tenho um convite" (F1) | Invite | `/convite` |
| Invite "Já tenho conta" (F1) | Login | `navigate("/", { state: { authNotice: "INVITE_EXISTING_ACCOUNT" } })` (no code in the URL) |
| Forgot password success (F1) | Login | `navigate("/", { state: { authNotice: "PASSWORD_RESET" } })` |
| Invite register, sign-in failed (F1) | Login | `navigate("/", { state: { authNotice: "ACCOUNT_CREATED" } })` |

---

## 3. Seams (component stubs; owner replaces the body, keeps path, export and props)

All seam files export the component as **default and as a named export** of the same name.

| Seam | Path | Export | Props | Rendered by | Owner | Stub renders |
|---|---|---|---|---|---|---|
| Patient Plans tab | `src/features/plans/PatientPlansTab.js` | `PatientPlansTab` | `{ student, canEdit, isOwner }` | F2 `patientsDetails` | F6 | `ds-empty` "Planos · Em construção." |
| Patient Evolution tab ("Evolução recente" + record link) | `src/features/evolution/PatientEvolutionTab.js` | `PatientEvolutionTab` | `{ student, canEdit, isOwner }` | F2 `patientsDetails` | F7 | `ds-empty` placeholder |
| Patient Assessments tab | `src/features/assessments/PatientAssessmentsTab.js` | `PatientAssessmentsTab` | `{ student, canEdit, isOwner }` | F2 `patientsDetails` | F8 | `ds-empty` placeholder |
| AI anamnese summary block | `src/features/evolution/AnamneseAiSummary.js` | `AnamneseAiSummary` | `{ student, canEdit, isOwner }` | F2 `patientsDetails` (anamnese tab) | F7 | `ds-empty` placeholder |
| Notification bell | `src/features/notifications/NotificationBell.js` | `NotificationBell` | `{ className? }` | F0 NavBar (top bar, every page with a NavBar, desktop and mobile) | F8 | 44px link to `/notificacoes`, `aria-label="Notificações"`, class `ds-nav__icon-btn`. Use `.ds-nav__badge` (in NavBar CSS) for the counter; aria-label per gap-e4 §F1. |
| Pending items (Home) | `src/features/patients/PendingItemsCard.js` | `PendingItemsCard` | `{ limit? }` | F6 Home | F2 | `null` (renders nothing until implemented) |
| Plan suggestions (Home) | `src/features/plans/PlanSuggestionsCard.js` | `PlanSuggestionsCard` | none | F6 Home | F6 | `null`; hidden at 0 suggestions |
| Game player | `src/features/games/GamePlayer.js` | `GamePlayer` | `{ task, onFinish(result), preview }` — `result = { completed, correct, attempts, errors, durationMs }` (gap-e5 §8.4), called exactly once; `preview` = practice, nothing sent | F5 `sessionInit`, F4 `playActivity` / detail | F5 | "Tipo de atividade indisponível" |
| Printable sheet | `src/features/activities/PrintableSheet.js` | `PrintableSheet` | `{ task, childName? }` | F4 `printable` | F4 | title placeholder |

Props semantics for the four patient-detail seams (F2 computes them):
- `student` — the student object as F2 loaded it (includes `id`, `name`, `access`, `ownerName?`, `status?`).
- `isOwner` — `isPatientOwner(student)`.
- `canEdit` — `patientPermissions(student, clinic).canCreateRecords` (owner **or** shared colleague, and not archived). Tabs hide "Criar…/Nova…/Registrar…" when false, keep all reading.

Session ↔ agenda: the router-state contract of the session flow is **`src/pages/session/FLOW_CONTRACT.md`** (F5 keeps it true).

---

## 4. NavBar (`src/components/ui/NavBar`, F0)

- Desktop top bar: Início, Agenda, Alunos, Atividades, Relatórios, Anamneses, **Recursos** · bell · avatar menu. At ≤1024px Relatórios and Anamneses hide (both are in Recursos).
- Mobile (≤768px): top bar logo · bell · avatar menu; tab bar **Início, Agenda, Alunos, Atividades, Recursos**.
- Avatar menu: name + "{profissão} · {papel}", Perfil (`/Profile`), Equipe (`/equipe`), Preferências de notificação (`/perfil/notificacoes`), Ajuda (`/ajuda`), Trocar senha (`/perfil/trocar-senha`), Sair (confirm "Sair da conta?" → `logout()`).
- `activePage` values: `dashboard`, `agenda`, `students`, `activities`, `reports`, `anamnese`, `resources`, `profile`, `notifications`. On mobile, `reports` / `anamnese` / `notifications` light the Recursos tab; `profile` lights none. Without the prop the key is derived from the URL.
- The Recursos hub (`/recursos`) lists every new destination; "Entrar numa equipe" shows only when `me.clinic` is absent.
