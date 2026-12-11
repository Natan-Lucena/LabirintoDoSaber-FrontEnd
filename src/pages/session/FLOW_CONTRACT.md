# Session flow: router-state contract

Owner: front F5 (session and games). This file describes what the flow does NOW (branch `feat/mobile-parity`, mobile-parity change). Callers from other fronts rely only on what is written here; ask F5 for anything new.

Specs: `gap-e1-3.md` §2.5 (linkage and resume), `gap-e4.md` §B (session end → evolution) and §H1 (units), `gap-e5.md` §8.4/§8.5 (games in a session).

General facts:

- Routes `/Session`, `/SessionTitle`, `/SessionType`, `/SessionNotebook`, `/SessionGroup`, `/SessionActivities`, `/SessionInit` (react-router matches case-insensitively). Data between steps travels in `location.state` (it survives a browser reload, it is lost when the user types the URL).
- The RUNNING session (after `POST /start`) is also stored in `localStorage["labirinto.sessionFlow.<userId>"]` = `{ v: 1, sessionId, studentId, sessionName, appointmentId, content, taskIds, savedAt }` (ids and the session name only — never student data or clinical text). It is written by `/SessionInit`, cleared when the session is finished, and lets the player be reopened without state and an open session be resumed (`src/pages/session/flowState.js`, `resume.js`).
- All calls go through `src/api/sessions.js` (shared axios client: Bearer token, 401 → login).
- Every "Voltar" in the wizard is SPA navigation carrying the state (no `<a href>`, no reload).

## 1. Entering the flow (what other fronts send)

| Caller | Call |
|---|---|
| Home "Iniciar Sessão" (no patient) | `navigate("/Session")` |
| Agenda / appointment detail / Home today list, appointment `PENDING` (F3, F6) | `navigate("/Session", { state: { studentId, appointmentId, student: { id, name, age, photoUrl } } })` (F3 sends exactly this; `appointmentId` is carried through steps 2–4 and sent in `POST /task-notebook-session/start`, verified with the mock) |
| Patient detail "Iniciar sessão" (F2) | `navigate("/Session", { state: { studentId, student? } })` |

Entry state accepted by `/Session` (and by every later step):

| Field | Type | Notes |
|---|---|---|
| `studentId` | string | the patient. `patientId` is accepted as an alias. If absent, `student.id` is used. |
| `student` | `{ id, name, photoUrl?, age? }` | optional, display only (avoids a lookup). Ignored when its `id` differs from `studentId`. |
| `appointmentId` | string | optional. Sent as `appointmentId` in `POST /start`; when the session is finished the backend marks a `PENDING` appointment `COMPLETED` (refresh agenda/home data when you come back). Kept only while the chosen patient is the entry patient. |
| `sessionName` | string | optional prefill of step 2. |
| `stay` | boolean | internal (step 2 "Voltar"): show the patient list instead of auto-forwarding. |

Behaviour with `studentId`: `/Session` checks `GET /task-notebook-session/student/:studentId` for an open session (`!finishedAt`).
- none → goes straight to `/SessionTitle` (`replace`), so the patient is not chosen again;
- one open → modal "Sessão em andamento" with **Retomar** (when resumable, see §3) and **Encerrar agora** (`POST /finish`; afterwards "Registrar evolução" or "Iniciar nova sessão");
- the check fails → "Não foi possível verificar sessões em andamento." + "Tentar novamente" (never creates a duplicate session, G-21).
- `studentId` not in `GET /student/` (archived / no access) → error "Aluno não encontrado." and the list.

## 2. Steps

State forwarded between steps 1→4 (`flowStateOut` in `flowState.js`): `{ studentId, appointmentId?, student?, sessionName? }`.

| Step | Route | Reads | Guards | Next | Back |
|---|---|---|---|---|---|
| 1 Aluno | `/Session` | entry state (§1) | — | `/SessionTitle` with `{ studentId, student, appointmentId? }` | history back (or `/home`) |
| 2 Nome | `/SessionTitle` | `studentId`, `student`, `appointmentId`, `sessionName` | no `studentId` → `/Session` | `/SessionType` + `sessionName` (trimmed, 1–100 chars, "Informe um nome com 1 a 100 caracteres.") | `/Session` with `{ ...state, stay: true }` |
| 3 Tipo | `/SessionType` | same | no `studentId` → `/Session`; no `sessionName` → `/SessionTitle` | `/SessionNotebook` \| `/SessionGroup` \| `/SessionActivities` with the same state | `/SessionTitle` with the state (name kept) |
| 4 Conteúdo | `/SessionNotebook`, `/SessionGroup`, `/SessionActivities` | same | same | `POST /start` → `/SessionInit` (below) | `/SessionType` with the state |

Step 2 shows the patient and, with `appointmentId`, the badge "Sessão do atendimento".

Step 4 lists: notebooks = `GET /task-notebook/` restricted to the educator's own (`notebook.educator === userId`; the backend refuses others with `NOTEBOOK_NOT_FOUND`); groups = `GET /task-group/list-by-educator`; activities = `GET /task/`. **Printables are never playable**: tasks with `type === "printable"` or `format === "PRINTABLE"` are hidden from the activity list and removed from the resolved task lists; a group/notebook with only printables cannot start. Task order of a notebook: `notebook.tasks`, then each group's `tasksIds` in `notebook.taskGroupsIds` order, then the remaining `taskGroups`, deduplicated. Tasks are loaded with `GET /task/:id` (library tasks are not in `GET /task/`).

`POST /task-notebook-session/start` body: `{ studentId, name, taskNotebookId? , appointmentId? }` — `taskNotebookId` **only** for notebook content (groups and single activities have no server link). Errors: `404 APPOINTMENT_NOT_FOUND` → "Atendimento não encontrado. Inicie a sessão sem vínculo?" + "Iniciar sem vínculo" (re-sends without `appointmentId`, never automatically); `404 NOTEBOOK_NOT_FOUND` → "Este caderno não pode ser usado para iniciar a sessão. Escolha outro."; `409 STUDENT_ARCHIVED` → shared message; network/timeout → the student's open session is looked up ("Não foi possível confirmar o início, mas há uma sessão aberta." + "Continuar sessão aberta"); otherwise "Não foi possível iniciar a sessão." + "Tentar novamente". The new session id is `response.id` (fallback `sessionId`).

### 2.7 `/SessionInit` — the player

Router state:

| Field | Type | Required | Notes |
|---|---|---|---|
| `sessionId` | string | yes (else the stored running flow is used; none → "Nenhuma sessão em andamento" + "Iniciar sessão") | |
| `studentId` | string | yes for resume/progress | |
| `student` | `{ id, name }` | no | shown in the end summary, passed to the evolution page |
| `sessionName` | string | no | falls back to the server session name |
| `appointmentId` | string | no | only informs the end summary ("O atendimento vinculado foi marcado como concluído.") |
| `content` | `{ kind: "notebook" \| "group" \| "task", id, name }` | no | stored with the running flow |
| `taskIds` | string[] | yes unless `tasks`/`task` | ordered; loaded with `GET /task/:id` when `tasks` is absent |
| `tasks` | Task[] | no | already loaded tasks (avoids refetching). Legacy: `task` (single object) still accepted. |
| `resume` | boolean | no | set by "Retomar"; a failure to read progress then shows "Não foi possível retomar a sessão agora." |

On load the player reads `GET /task-notebook-session/student/:studentId`, finds the session and starts at the **first task with neither an answer nor an activity result** (resume, reload). Already finished → "Esta sessão já foi encerrada" + "Registrar evolução". All tasks done → "Não há atividades pendentes nesta sessão." + "Encerrar sessão". The timer counts from the server `startedAt`.

Per task (gap-e5 §8.5):
- multiple choice (`multipleChoice`, `multipleChoiceWithMedia`, legacy without `type`) → `POST /task-notebook-session/answer { sessionId, taskId, selectedAlternativeId, timeToAnswer }` with **`timeToAnswer` in milliseconds**. `TASK_NOT_IN_NOTEBOOK` shows a neutral note and does not block; `TASK_ALREADY_ANSWERED` counts as recorded; other failures → "Tentar reenviar" (never automatic).
- `wordBuilder` / `colorMatch` / `memoryGame` → `GamePlayer` (`src/features/games`); when the game ends, `POST /task-notebook-session/activity-result { sessionId, taskId, completed, correct, attempts, errors, durationMs }` **once**. 201 or `409 RESULT_ALREADY_EXISTS` → "Resultado registrado" + "Próxima"/"Encerrar Sessão"; `409 SESSION_ALREADY_FINISHED` → "Ir para o encerramento"; 403 / `TASK_NOT_IN_NOTEBOOK` / `USE_ANSWER_ROUTE` / `PRINTABLE_NOT_PLAYABLE` / 404 codes → message and "Próxima" (definitive); network/timeout/other → "Tentar reenviar", "Próxima" hidden.
- printable, unknown type or incomplete game content → message + "Pular" (nothing sent).
- Game results never enter the accuracy (G-65).

Header "Voltar" asks "Sair da sessão?" (the session stays open and can be resumed) and goes back without finishing. Black-and-white mode (`localStorage.sessionBnW`) also applies to the games; the colour game then prints the colour names on the swatches.

## 3. Resume ("Retomar")

Possible when this browser started the session (stored running flow with the same `sessionId`) **or** the session has `taskNotebookId` (the notebook gives the task order on any device). Otherwise only "Encerrar agora" ("Esta sessão foi iniciada em outro aparelho e não pode ser retomada aqui. Encerre-a para iniciar outra."). Copy: "O caderno desta sessão não está mais disponível.", "Não foi possível retomar a sessão agora.". Retomar navigates to `/SessionInit` with `{ sessionId, studentId, student, sessionName, appointmentId?, content, taskIds, resume: true }`.

## 4. Session end

1. The last task's button reads "Encerrar Sessão" ("Pular e encerrar" on an unplayable last task) → `POST /task-notebook-session/finish { sessionId }`. `409 SESSION_ALREADY_FINISHED` counts as finished; on network/timeout the student's sessions are read and a session with `finishedAt` counts as finished; otherwise "Não foi possível encerrar a sessão. Tente novamente." / "Não foi possível confirmar o encerramento. Verifique a conexão e tente novamente." with "Tentar novamente" / "Voltar à sessão". Never retried automatically.
2. The stored running flow is cleared and the summary "Sessão encerrada" opens (time, accuracy of multiple choice, activities done, games summary "{n} jogos · {c} concluídos · {k} sem erro").
3. **Registrar evolução** → `navigate(`/evolucao/sessao/${sessionId}`, { replace: true, state: { studentId, studentName, from: "session" } })` (front F7). **Registrar depois** → `/home` (the session appears in F7's pending evolutions).
4. The observation step: since delivery 4 (gap-e4 §B, G-56) the evolution replaces the post-session observation — its `descriptiveRecord` is copied by the server into the session `observation`, which `ReportSession` keeps showing. The player therefore no longer calls `POST /task-notebook-session/observation` (the function stays in `src/api/sessions.js`).

## 5. Related screen

`/ReportSession` reads `state.sessionId` (or `?sessionId=`): `GET /task-notebook-session/report/:sessionId`. `totalTimeSession` is seconds; `averageTimePerQuestion`, `averageCorrectTime`, `averageIncorrectTime` are milliseconds and may be `null` ("—"); percentages may be `null`. Shows "Atividades jogadas" when `activitySummary.total > 0`, "Ver evolução" (`/evolucao/:evolutionId`) or "Registrar evolução", and "Imprimir".
