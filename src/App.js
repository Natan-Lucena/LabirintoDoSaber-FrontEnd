import "./App.css";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import LoginPage from "./pages/Login/index";
import RegisterPage from "./pages/Register/index";
import ForgotPasswordPage from "./pages/forgotPassword/index";
import ResetPasswordPage from "./pages/resetPassword/index.js";
import HomePage from "./pages/Home/index";
import AlunosPage from "./pages/patients";
import AlunosDetails from "./pages/patientsDetails";
import CreateActivitiePage from "./pages/CreateNewActivitie";
import ActivitiesMain from "./pages/mainActivities/index.js";
import AddNotebook from "./pages/addNotebook/index.js";
import CreateTaskGroupPage from "./pages/createTaskGroup";
import ManageActivitiesPage from "./pages/ManageActivities";
import ActivityDetailsPage from "./pages/ActivityDetails";
import ManageGroupPage from "./pages/ManageGroup";
import GroupDetailsPage from "./pages/GroupDetails";
import ManageNotebookPage from "./pages/ManageNotebook";
import NotebookDetailsPage from "./pages/NotebookDetails";
import GroupSelectPage from "./pages/GroupSelect";
import SessionPage from "./pages/session";
import SessionTitlePage from "./pages/sessionTitle";
import SessionTypePage from "./pages/sessionType";
import SessionGroupPage from "./pages/sessionGroup";
import SessionNotebookPage from "./pages/sessionNotebook";
import SessionActivitiesPage from "./pages/sessionActivities";
import MainReport from "./pages/mainReport";
import ReportPacient from "./pages/ReportPacient/index.js";
import ReportSession from "./pages/ReportSession/index.js";
import Profile from "./pages/Profile";
import SessionInitPage from "./pages/sessionInit";
import EditStudentPage from "./pages/EditStudent";
import AnamnesePage from "./pages/anamnese";
import AnamneseFormPage from "./pages/anamneseForm";
import AnamneseResponderPage from "./pages/anamneseResponder";
import AgendaPage from "./pages/agenda";


// Foundation (F0)
import { SessionProvider } from "./auth/SessionProvider";
import RequireAuth from "./auth/RequireAuth";
import { ToastProvider } from "./components/ui/Toast";
import { ConfirmProvider } from "./components/ui/ConfirmDialog";
import ResourcesPage from "./pages/resources";

// New routes - stubs replaced by their owners (see ROUTES_AND_SEAMS.md)
// F1 Account, team, help
import InvitePage from "./pages/invite";
import InviteRegisterPage from "./pages/invite/InviteRegister";
import ChangePasswordPage from "./pages/changePassword";
import JoinTeamPage from "./pages/joinTeam";
import NotificationPreferencesPage from "./pages/notificationPreferences";
import TeamPage from "./pages/team";
import HelpPage from "./pages/help";
import TutorialDetailPage from "./pages/help/TutorialDetail";
// F3 Agenda
import AppointmentDetailsPage from "./pages/appointmentDetails";
// F4 Activities
import EditActivityPage from "./pages/editActivity";
import PrintablePage from "./pages/printable";
import PlayActivityPage from "./pages/playActivity";
// F6 Plans
import PlansPage from "./pages/plans";
import NewPlanPage from "./pages/plans/NewPlan";
import PlanSuggestionsPage from "./pages/plans/PlanSuggestions";
import PlanDetailPage from "./pages/plans/PlanDetail";
// F7 Evolution & anamnese
import EvolutionHubPage from "./pages/evolution";
import RegisterEvolutionPage from "./pages/evolution/RegisterEvolution";
import EvolutionDetailPage from "./pages/evolution/EvolutionDetail";
import EditEvolutionPage from "./pages/evolution/EditEvolution";
import PatientRecordsPage from "./pages/evolution/PatientRecords";
import AnamneseSummaryPage from "./pages/evolution/AnamneseSummary";
// F8 Scales, reports, notifications
import AssessmentsHubPage from "./pages/assessments";
import ApplyScalePage from "./pages/assessments/ApplyScale";
import ScaleResultPage from "./pages/assessments/ScaleResult";
import NewReportPage from "./pages/reports/NewReport";
import ReportHistoryPage from "./pages/reports/ReportHistory";
import ReportPreviewPage from "./pages/reports/ReportPreview";
import NotificationsPage from "./pages/notifications";

/** /relatorios -> /relatorios/novo, keeping ?studentId= */
function ReportsIndexRedirect() {
  const location = useLocation();
  return <Navigate to={`/relatorios/novo${location.search}`} replace />;
}

function App() {
  return (
    <div className="App">
      <ToastProvider>
        <ConfirmProvider>
          <SessionProvider>
            <Routes>
              {/* Public: no guard */}
              <Route path="/" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgotPassword" element={<ForgotPasswordPage />} />
              <Route path="/resetPassword" element={<ResetPasswordPage />} />
              <Route path="/convite" element={<InvitePage />} />
              <Route path="/convite/cadastro" element={<InviteRegisterPage />} />
              <Route path="/convite/:codigo" element={<InvitePage />} />

              {/* Private: everything below requires a valid token */}
              <Route element={<RequireAuth />}>
                <Route path="/home" element={<HomePage />} />
                <Route path="/alunos" element={<AlunosPage />} />
                <Route path="/alunos/:studentId" element={<AlunosDetails />} />
                <Route path="/alunosDetails" element={<AlunosDetails />} />
                <Route path="/CreateNewActivitie" element={<CreateActivitiePage />} />
                <Route path="/activitiesMain" element={<ActivitiesMain />} />
                <Route path="/addNotebook" element={<AddNotebook />} />
                <Route path="/GroupActivities" element={<CreateTaskGroupPage />} />
                <Route path="/ManageActivities" element={<ManageActivitiesPage />} />
                <Route path="/activityDetails" element={<ActivityDetailsPage />} />
                <Route path="/ManageGroup" element={<ManageGroupPage />} />
                <Route path="/GroupDetails" element={<GroupDetailsPage />} />
                <Route path="/ManageNotebook" element={<ManageNotebookPage />} />
                <Route path="/NotebookDetails" element={<NotebookDetailsPage />} />
                <Route path="/GroupSelect" element={<GroupSelectPage />} />
                <Route path="/Session" element={<SessionPage />} />
                <Route path="/SessionTitle" element={<SessionTitlePage />} />
                <Route path="/SessionType" element={<SessionTypePage />} />
                <Route path="/SessionGroup" element={<SessionGroupPage />} />
                <Route path="/SessionNotebook" element={<SessionNotebookPage />} />
                <Route path="/SessionActivities" element={<SessionActivitiesPage />} />
                <Route path="/MainReport" element={<MainReport />} />
                <Route path="/ReportPacient" element={<ReportPacient />} />
                <Route path="/ReportSession" element={<ReportSession />} />
                <Route path="/Profile" element={<Profile />} />
                <Route path="/SessionInit" element={<SessionInitPage />} />
                <Route path="/EditStudent" element={<EditStudentPage />} />
                <Route path="/anamnese" element={<AnamnesePage />} />
                <Route path="/anamnese/criar" element={<AnamneseFormPage />} />
                <Route path="/anamnese/editar" element={<AnamneseFormPage />} />
                <Route path="/anamnese/responder" element={<AnamneseResponderPage />} />
                <Route path="/agenda" element={<AgendaPage />} />

                {/* F0 */}
                <Route path="/recursos" element={<ResourcesPage />} />

                {/* F1 Account, team, help */}
                <Route path="/perfil/trocar-senha" element={<ChangePasswordPage />} />
                <Route path="/perfil/entrar-equipe" element={<JoinTeamPage />} />
                <Route path="/perfil/notificacoes" element={<NotificationPreferencesPage />} />
                <Route path="/equipe" element={<TeamPage />} />
                <Route path="/ajuda" element={<HelpPage />} />
                <Route path="/ajuda/:tutorialId" element={<TutorialDetailPage />} />

                {/* F3 Agenda */}
                <Route path="/agenda/:appointmentId" element={<AppointmentDetailsPage />} />

                {/* F4 Activities */}
                <Route path="/atividades/:taskId/editar" element={<EditActivityPage />} />
                <Route path="/atividades/:taskId/imprimir" element={<PrintablePage />} />
                <Route path="/atividades/:taskId/jogar" element={<PlayActivityPage />} />

                {/* F6 Plans */}
                <Route path="/planos" element={<PlansPage />} />
                <Route path="/planos/novo" element={<NewPlanPage />} />
                <Route path="/planos/sugestoes" element={<PlanSuggestionsPage />} />
                <Route path="/planos/:planId" element={<PlanDetailPage />} />

                {/* F7 Evolution & anamnese */}
                <Route path="/evolucao" element={<EvolutionHubPage />} />
                <Route path="/evolucao/sessao/:sessionId" element={<RegisterEvolutionPage />} />
                <Route path="/evolucao/:evolutionId" element={<EvolutionDetailPage />} />
                <Route path="/evolucao/:evolutionId/editar" element={<EditEvolutionPage />} />
                <Route path="/alunos/:studentId/prontuario" element={<PatientRecordsPage />} />
                <Route path="/alunos/:studentId/anamnese/sintese" element={<AnamneseSummaryPage />} />

                {/* F8 Scales, reports, notifications */}
                <Route path="/avaliacoes" element={<AssessmentsHubPage />} />
                <Route path="/avaliacoes/aplicar/:templateId" element={<ApplyScalePage />} />
                <Route path="/avaliacoes/resultado/:applicationId" element={<ScaleResultPage />} />
                <Route path="/relatorios" element={<ReportsIndexRedirect />} />
                <Route path="/relatorios/novo" element={<NewReportPage />} />
                <Route path="/relatorios/historico" element={<ReportHistoryPage />} />
                <Route path="/relatorios/:reportId" element={<ReportPreviewPage />} />
                <Route path="/notificacoes" element={<NotificationsPage />} />

                {/* Unknown private URL -> home (logged-out users are sent to "/" by the guard) */}
                <Route path="*" element={<Navigate to="/home" replace />} />
              </Route>
            </Routes>
          </SessionProvider>
        </ConfirmProvider>
      </ToastProvider>
    </div>
  );
}

export default App;
