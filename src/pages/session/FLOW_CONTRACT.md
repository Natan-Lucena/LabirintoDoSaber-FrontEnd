# Session flow: router-state contract (as of today)

This document describes exactly what the session flow does TODAY. Line numbers refer to the files at the time of writing (branch `feat/mobile-parity`). Nothing here is aspirational.

General facts:

- Routes are declared in `src/App.js:60-65` and `:70`. react-router matches paths case-insensitively, so `navigate("/sessionInit")` reaches the route declared as `/SessionInit`. Either casing is fine for callers.
- All data between steps travels ONLY in `location.state`. There is no context, no store, no query string and no localStorage for flow data. Reloading the browser on any step after `/Session` loses the state (the page then behaves as described under "Reads" -> missing).
- Every API call uses `process.env.REACT_APP_API_BASE_URL` and `Authorization: Bearer <localStorage.authToken>`.
- The wizard header `SessionFlowHeader` (`src/pages/session/SessionFlowHeader.js`) renders the back control. `back={{ href }}` renders a plain `<a href>` (line 28-31), which is a FULL PAGE LOAD (no router state, no SPA navigation). `back={{ onClick }}` renders a `<button>` (line 32-35).

## 1. Flow diagram

```
Home "Iniciar Sessão"  --navigate("/session") (no state)-->  /Session            (step 1 Aluno)
/Session  --{ studentId }-->                                 /SessionTitle       (step 2 Nome)
/SessionTitle --{ studentId, sessionName }-->                /SessionType        (step 3 Tipo)
/SessionType --{ studentId, sessionName }--> one of:
      /SessionNotebook    (step 4 Conteúdo, "Selecionar Cadernos")
      /SessionGroup       (step 4 Conteúdo, "Selecionar Grupo de Atividades")
      /SessionActivities  (step 4 Conteúdo, "Selecionar Atividades")
each of the three: POST /task-notebook-session/start, then
   --{ sessionId, studentId, itemType, groupName | task, tasks }--> /SessionInit (the player)
/SessionInit --finish: POST /finish, modal, POST /observation--> navigate("/home")
```

Back navigation: `/SessionTitle` -> `/session` (SPA, no state); `/SessionType` -> `/sessionTitle` with `{ patientId }`; the three step-4 pages -> `/sessionType` via `<a href>` (full reload, state lost); `/Session` -> `/Home` via `<a href>`; `/SessionInit` -> `navigate(-1)`.

## 2. Steps

### 2.1 `/Session` (`src/pages/session/index.js`) - choose the student

**Reads**: nothing. It does not call `useLocation` and ignores any state passed in.

**Other inputs**:

| Kind | Detail | Line |
|---|---|---|
| localStorage read | `authToken`. Missing -> `console.error` and `navigate("/")` (login) | 27-33 |
| API | `GET /student/` (no body). Used fields: `id`, `name`, `age`, `photoUrl`, `learningTopics[0]` (badge, default "Geral") | 40-55 |
| API error | HTTP 401 -> `alert("Sessão expirada.")` + `navigate("/")`. Other errors: only `console.error`, empty list ("Nenhum aluno cadastrado.") | 62-70 |

**Passes on**:

| Trigger | Target | State | Line |
|---|---|---|---|
| Click on a student | `/sessionTitle` | `{ studentId: <student.id> }` | 80-83 |
| "Voltar" | `/Home` via `<a href>` (full reload) | none | 110 |

**Notes**: Only the id is passed; the student name, age, photo, etc. are not. The list is paginated 3 per page (line 20) and filtered client-side by name.

### 2.2 `/SessionTitle` (`src/pages/sessionTitle/index.js`) - name the session

**Reads** (effect at lines 30-42, only if `location.state` is truthy):

| Field | Type | Required | If missing | Line |
|---|---|---|---|---|
| `studentId` | string (student id) | One of the two is required | see below | 32 |
| `patientId` | string (alias of `studentId`) | idem; `studentId` wins if both are present (`studentId \|\| patientId`) | see below | 32 |

If neither is present (or `location.state` is null), `studentId` stays `null`, there is NO redirect and the page renders normally. A `console.warn("Nenhum ID de aluno encontrado.")` is emitted only when state exists (line 39). The error surfaces only when the user clicks "Próximo": `alert("Erro: Aluno não identificado. Volte e selecione o aluno novamente.")` and the flow stops (lines 52-57). No other state field is read.

**Other inputs**: none (no API, no localStorage). Local input: `sessionName` text; empty/whitespace -> `alert("Por favor, dê um nome à sessão.")` (lines 46-49). The name is NOT pre-filled from state.

**Passes on**:

| Trigger | Target | State | Line |
|---|---|---|---|
| "Próximo" (after validation) | `/sessionType` | `{ studentId, sessionName }` (sessionName is the raw, untrimmed string; only the validation uses `trim()`) | 64-69 |
| "Voltar" | `/session` | none (SPA navigate) | 72-74 |

**Notes**: Logs the whole `location.state` to the console (line 33) and the student id/name (lines 37, 59-60). Any extra state keys (e.g. `appointmentId`) are received but not read and are NOT forwarded.

### 2.3 `/SessionType` (`src/pages/sessionType/index.js`) - choose content kind

**Reads** (line 40: `const { studentId, sessionName } = location.state || {}`):

| Field | Type | Required | If missing | Line |
|---|---|---|---|---|
| `studentId` | string | effectively required | only `console.warn("Atenção: studentId ou sessionName estão faltando!")` (line 48); no redirect, no alert; the page renders and forwards `undefined` | 40, 47-49 |
| `sessionName` | string | effectively required | same as above | 40, 47-49 |

**Other inputs**: none (no API, no localStorage). Logs `location.state` and the destructured values (lines 43-44).

**Passes on**:

| Trigger | Target | State | Line |
|---|---|---|---|
| "Selecionar Cadernos" | `/sessionNotebook` | `{ studentId, sessionName }` | 53-58 |
| "Selecionar Grupo de Atividades" | `/sessionGroup` | `{ studentId, sessionName }` | 60-65 |
| "Selecionar Atividades" | `/sessionActivities` | `{ studentId, sessionName }` | 67-75 |
| "Voltar" | `/sessionTitle` | `{ patientId: studentId }` (sessionName is dropped; the title input comes back empty) | 77-81 |

**Notes**: Forwards exactly two keys; any other state key is dropped here. With missing values it still navigates, carrying `undefined` values.

### 2.4 `/SessionNotebook` (`src/pages/sessionNotebook/index.js`) - choose a notebook and start

**Reads** (line 15: `const { studentId, sessionName } = location.state || {}`):

| Field | Type | Required | If missing | Line |
|---|---|---|---|---|
| `studentId` | string | required to start | `console.warn` at mount (41-43); on "Iniciar Sessão": `alert("Erro: Dados do aluno perdidos. Reinicie o fluxo.")` and stop | 118-121 |
| `sessionName` | string | not validated | warn only; sent as `name: undefined` (key omitted by JSON) to `/start` | 41-43, 192 |

**Other inputs**:

| Kind | Detail | Line |
|---|---|---|
| localStorage read | `authToken`; missing at load -> `navigate("/")` | 50-54 |
| API | `GET /task-notebook/` and `GET /task/` in parallel (no body); errors only `console.error` | 59-65, 94-97 |
| localStorage read | `authToken` again for start (no check) | 187 |
| API | `POST /task-notebook-session/start` body `{ studentId, name: sessionName, notebookId: selectedNotebook.id }` | 190-202 |

Client-side checks before start: no notebook selected -> `alert("Por favor, selecione um caderno.")` (113-116); notebook with zero tasks -> `alert("Este caderno está vazio ...")` (144-150); tasks cannot be resolved against `GET /task/` -> `alert("Erro: Não foi possível carregar os detalhes das atividades.")` (180-184). Start failure -> `alert("Não foi possível iniciar a sessão. Verifique a conexão.")` (218). The start response is read as `response.data.sessionId || response.data.id` (204); there is NO check that it is non-empty here (unlike the other two pages).

**Passes on**:

| Trigger | Target | State | Line |
|---|---|---|---|
| "Iniciar Sessão" success | `/sessionInit` | `{ sessionId, studentId, itemType: "notebook", groupName: selectedNotebook.name, tasks: resolvedTasks }` | 207-215 |
| "Voltar" | `/sessionType` via `<a href>` (full reload) | none | 248 |

`resolvedTasks` (153-178) is an array of full task objects from `GET /task/` (or embedded objects) spread as-is, with `id` normalised to `_id || id` and `alternatives` normalised to `[{...opt, id: opt._id || opt.id || String(index), text: opt.text || opt.label || "Opção"}]`. Tasks come from `notebook.taskGroups[].tasksIds` if the notebook has groups, otherwise `notebook.tasksIds || tasks` (129-142).

**Notes**: The back link is a hard reload, so `studentId`/`sessionName` are lost when going back to `/sessionType` (the user must restart from the student). The task list is resolved client-side; the backend `/start` response's task list (if any) is not used.

### 2.5 `/SessionGroup` (`src/pages/sessionGroup/index.js`) - choose a task group and start

**Reads** (line 15): same destructuring `{ studentId, sessionName }`.

| Field | Type | Required | If missing | Line |
|---|---|---|---|---|
| `studentId` | string | NOT validated in the handler | `console.warn` at mount (41-43) only; start is still attempted with `studentId: undefined` and the backend decides (failure -> `alert("Erro ao iniciar. Verifique o console para detalhes.")`) | 164-168, 196 |
| `sessionName` | string | not validated | same | 41-43 |

**Other inputs**:

| Kind | Detail | Line |
|---|---|---|
| localStorage | `authToken`; missing at load -> `navigate("/")`; 401 on load -> `navigate("/")` | 50-53, 78-80 |
| API | `GET /task-group/list-by-educator` and `GET /task/` in parallel | 60-66 |
| API | `POST /task-notebook-session/start` body `{ studentId, name: sessionName, taskGroupId: selectedGroup.id }` | 164-174 |

Checks: no group -> `alert("Selecione um grupo.")` (99-102); empty group -> `alert("Este grupo está vazio (sem atividades).")` (107-110); tasks unresolved -> `alert("Erro: Não foi possível carregar os detalhes das atividades.")` (153-157); missing session id in response -> throws "O servidor não retornou o ID da sessão." (178-180), caught by the generic alert.

**Passes on**:

| Trigger | Target | State | Line |
|---|---|---|---|
| "Iniciar Sessão" success | `/sessionInit` | `{ sessionId: realSessionId, studentId, itemType: "group", groupName: selectedGroup.name, tasks: resolvedTasks }` | 185-193 |
| "Voltar" | `/sessionType` via `<a href>` (full reload) | none | 219 |

`resolvedTasks` normalisation is identical to 2.4 (115-151), built from `selectedGroup.tasksIds || selectedGroup.tasks`.

**Notes**: Logs each processed task prompt and the resolved tasks (126, 182). Same hard-reload back behaviour as 2.4.

### 2.6 `/SessionActivities` (`src/pages/sessionActivities/index.js`) - choose a single task and start

**Reads** (line 14): `{ studentId, sessionName }`.

| Field | Type | Required | If missing | Line |
|---|---|---|---|---|
| `studentId` | string | required to start | `console.warn("Dados da sessão ausentes.")` at mount (35-37); on start `alert("Erro: Nenhum aluno identificado. Volte e selecione o aluno.")` and stop | 89-92 |
| `sessionName` | string | not validated | warn only; sent as `name: undefined` | 35-37, 103 |

**Other inputs**:

| Kind | Detail | Line |
|---|---|---|
| localStorage | `authToken`; if missing the code only has an empty comment (no redirect; requests go out with `Bearer null`) | 43-46 |
| API | `GET /task` (no trailing slash), mapped to `{ id, name: task.prompt, category, originalData: task }`; errors only `console.error` | 51-61, 65-68 |
| API | `POST /task-notebook-session/start` body `{ studentId, name: sessionName, taskId: selectedActivity.id }` | 101-118 |

Checks: no selection -> `alert("Selecione uma atividade.")` (84-87); no session id in response -> throws (126-128). HTTP error -> `alert("Erro ao iniciar: <status> - <JSON body>")`; no response -> `alert("Erro de conexão. Verifique sua internet.")` (142-151).

**Passes on**:

| Trigger | Target | State | Line |
|---|---|---|---|
| "Iniciar Sessão" success | `/sessionInit` | `{ sessionId: realSessionId, studentId, itemType: "activity", task: selectedActivity.originalData }` (single raw task object from `GET /task`, NOT normalised; key is `task`, not `tasks`) | 131-138 |
| "Voltar" | `/sessionType` via `<a href>` (full reload) | none | 182 |

**Notes**: This is the only page that sends `task` (singular) and does not send `groupName`.

### 2.7 `/SessionInit` (`src/pages/sessionInit/index.js`) - the player

**Reads** (line 259: `const { task, tasks, sessionId } = location.state || {}`):

| Field | Type / shape | Required | If missing | Line |
|---|---|---|---|---|
| `tasks` | array of task objects. Each needs `id` or `_id` (used for `GET /task/:id`, answer payload and React key). Also used for rendering: `prompt` (or `question`), `imageFile`, `audioFile`, `alternatives` (or `options`), each alternative with `id`/`_id`, `text`/`label` | one of `tasks` / `task` is required | see below | 259-261, 294, 332, 411-417 |
| `task` | single task object, same shape (wrapped as `[task]`) | alternative to `tasks`; `tasks` wins if both are present (`tasks ? tasks : task ? [task] : []`) | see below | 261 |
| `sessionId` | string (UUID of the session returned by `/start`) | required for persistence, but not enforced | see below | 259, 346, 371-374, 388 |

Missing behaviour:

- No `tasks` and no `task` (or state lost on reload): `sessionActivities = []`; the screen shows the card with "Carregando..." forever (lines 498-501) and the buttons stay disabled. There is NO redirect and no alert. The back button (`navigate(-1)`) is the only way out.
- No `sessionId`: the player works visually, but `POST /answer` is sent with `sessionId: undefined` (the key is omitted by JSON, so the backend will most likely reject it; the error is swallowed, see below); on the last activity `finishSession` skips `/finish` and opens the observation modal directly (371-374); `handleSaveObservation` skips `/observation` and navigates to `/home` (388, 400).
- Fields received in state but IGNORED by the player: `studentId`, `itemType`, `groupName` (passed by steps 2.4-2.6, never read here).

**Other inputs**:

| Kind | Detail | Line |
|---|---|---|
| localStorage read/write | `sessionBnW` ("1"/"0"), black-and-white mode, read at init and written on change | 271, 277-279 |
| localStorage read | `authToken` | 297, 353, 377, 390 |
| API | `GET /task/:taskId` using raw `fetch` (not axios), on each activity change; result stored as `taskDetails` and used for `alternatives` (with `isCorrect`) | 294-305 |
| API | `POST /task-notebook-session/answer` body `{ sessionId, taskId, selectedAlternativeId, timeToAnswer }` (`timeToAnswer` in whole seconds since the question was shown) | 345-356 |
| API | `POST /task-notebook-session/finish` body `{ sessionId }` | 379 |
| API | `POST /task-notebook-session/observation` body `{ sessionId, observation }` (trimmed text) | 391-395 |

**Passes on**:

| Trigger | Target | State | Line |
|---|---|---|---|
| Header back button | `navigate(-1)` (browser history; normally returns to the step-4 page, whose own state is gone because of the hard-reload links... see Notes) | none | 450 |
| Modal "Pular" | `/home` | none | 577 |
| Modal "Salvar Observação" (always ends with navigate, even if the POST fails) | `/home` | none | 400 |
| `finish` request fails | `alert("Sessão encerrada.")` then `/home` | none | 382-383 |

**Notes**:

- No guard, no redirect when the state is invalid (see "Missing behaviour").
- The answer is not retried; a failing `POST /answer` only does `console.error` and, if the local alternative could not be found, marks the answer as incorrect (364-367).
- The correctness shown to the user is computed locally from `taskDetails.alternatives[].isCorrect` (308-318, 334-343); the backend response is used only as a fallback (358-363).
- "Taxa de acerto" is `correctAnswers / tasks.length` (443).
- The only game type supported is the multiple-choice task rendering (variants chosen by presence of `imageFile`/`audioFile`: mixed, visual, audio, construction, lines 425-435). There is no game-type field in state.
- Reloading the page (F5) loses `location.state` -> permanent "Carregando...". The player has no resume capability; progress (current index, timer, correct count) is React state only.
- Timer (`sessionTimeElapsed`) is local and is paused only while the observation modal is open (281-285). It is not sent to the backend.

## 3. Entry points from outside the flow

| Caller (file:line) | Target | State |
|---|---|---|
| `src/pages/Home/index.js:267` ("Iniciar Sessão" banner button) | `/session` | none |
| `src/components/ui/NavBar/index.js:69` | its "Atividades" item goes to `/activitiesMain`, NOT into the session flow | n/a |

That is the only code that navigates into any of the seven routes from outside the flow. `src/pages/patientsDetails/index.js` does not navigate into the flow today (its only session-related navigation is `navigate("/ReportSession", { state: { sessionId } })` at line 615, which is a report screen, not part of this flow). The same goes for `ReportPacient`, `mainReport` and `Home:469`: they navigate to `/ReportSession` only.

Nothing in the app currently navigates directly to `/SessionTitle`, `/SessionType`, `/SessionNotebook`, `/SessionGroup`, `/SessionActivities` or `/SessionInit` from outside the flow. Any external caller doing so would rely on the "Reads" tables above (for example, an external caller can enter `/SessionTitle` directly with `{ studentId }` or `{ patientId }`, skipping `/Session`; see Section 2.2 for the validation that applies).

## 4. Fields that are NOT supported today

| Item | Status | Evidence |
|---|---|---|
| `appointmentId` in router state | absent. No step reads, forwards or sends it. Extra state keys are ignored by 2.2 and dropped at the first re-navigation (2.2 forwards only `studentId`, `sessionName`). | 2.1-2.7 |
| Appointment linkage in `POST /task-notebook-session/start` | absent. No body contains `appointmentId` (or any appointment field). | sessionNotebook:190-194, sessionGroup:164-168, sessionActivities:101-107 |
| `student` object in state | absent. Only the string `studentId` (or alias `patientId` in SessionTitle) is accepted. No name/photo/age is carried or displayed after step 1. | session:82, sessionTitle:32 |
| `taskNotebookId` | absent under that name. The start body uses `notebookId` (notebook), `taskGroupId` (group) or `taskId` (single task), exactly one per call. | sessionNotebook:193, sessionGroup:167, sessionActivities:104 |
| Resume of an existing session | absent. `/SessionInit` always starts at activity index 0 and always receives its tasks via state; there is no call that fetches an existing session's progress and no `resume`/`startIndex`/`answers` field. Every "Iniciar Sessão" calls `/start` and creates a new session. | sessionInit:259-262 |
| Skipping steps with a prefilled `sessionName` or content selection | absent. `/SessionTitle` always requires typing the name; the content step always requires a user selection. A caller can only skip `/Session` (by entering `/SessionTitle` with `studentId`) or enter `/SessionType`/step-4 pages directly with `{ studentId, sessionName }`. | 2.2-2.6 |
| Game type / game selection field | absent. See 2.7 Notes. | sessionInit:425-435 |
| Navigation to an evolution screen after finishing | absent. The only destination after finishing is `/home`. | sessionInit:382-383, 400, 577 |
| Passing `tasks`/`sessionId` into `/SessionInit` from outside the flow | possible in principle (it only reads state), but the player does not validate it and never calls `/start` itself, so the caller would have to create the session first via `POST /task-notebook-session/start` and pass `sessionId` plus fully resolved `tasks`. | sessionInit:259 |
| Session id sent as `sessionId` in start response | read as `response.data.sessionId \|\| response.data.id`. | sessionNotebook:204, sessionGroup:176, sessionActivities:124 |

## 5. Session end today

Occurs in `SessionInit`:

1. On the last activity (`currentActivityIndex === tasks.length - 1`, line 321) the second button reads "Encerrar Sessão" (line 530) and becomes enabled once the current question is answered (`disabled={!isAnswered}`, 529). Click -> `handleNextOrFinish` -> `finishSession` (403-406).
2. `finishSession` (370-385):
   - without `sessionId`: opens the observation modal directly, no API call;
   - with `sessionId`: `POST /task-notebook-session/finish` body `{ sessionId }`; on success opens the modal; on failure `alert("Sessão encerrada.")` and `navigate("/home")` (the modal is never shown).
3. The observation modal "Encerramento da Sessão" (lines 536-584) shows "Tempo Total", "Taxa de acerto" and "Atividades realizadas" and a textarea ("Observações da Sessão"). The timer stops while it is open.
   - "Pular" -> `navigate("/home")`, no API call (577).
   - "Salvar Observação" (disabled while the text is empty) -> `handleSaveObservation` (387-401): if `sessionId` and non-empty text, `POST /task-notebook-session/observation` body `{ sessionId, observation }`; errors are only `console.error`; then ALWAYS `navigate("/home")` with no state.
4. The modal has no close button/overlay dismissal; the only exits are "Pular" and "Salvar Observação".
5. There is no way to end the session early: "Encerrar Sessão" only appears on the last activity. The header back button (`navigate(-1)`) leaves without calling `/finish`.

## 6. Keeping this file true

The session front (F5) owns these pages (`src/pages/session`, `sessionTitle`, `sessionType`, `sessionNotebook`, `sessionGroup`, `sessionActivities`, `sessionInit`) and must update this document in the same change whenever it alters the contract: accepted/forwarded state fields, routes, start/finish/answer/observation API calls and bodies, redirect and validation behaviour, or the post-session destination. Callers from other fronts (for example the agenda front) must rely only on what this file states and must not depend on any behaviour that is not written here; if they need something new, they should request it from the session front so it is implemented and documented here first.
