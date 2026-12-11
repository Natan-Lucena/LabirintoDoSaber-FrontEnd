// Reports: the server-side `/report` resource (gap-e4 §E, BE4 §3.6; M:src/api/endpoints/reports.ts)
// and the legacy student analysis used by /MainReport and /ReportPacient
// (gap-e1-3 §2.8; M:src/api/endpoints/session-analysis.ts).
//
// Report content is clinical data: never log it, never put it in URLs or toasts.
//
// Types (M:src/api/types.ts:790-909):
//   ReportOptions { types: {type,label,description,allowedSections[],defaultSections[]}[],
//                   sections: {section,label,sensitive}[], audiences: {audience,label}[],
//                   periods: {key:"30d"|"90d"|"180d",label,days}[], maxPeriodDays: 365 }
//   Report { id, authorName?, studentId, studentName, educatorId, type, audience, period:{from,to},
//            sections[], content: ReportContent, synthesisFailed, createdAt, shares: {channel:"SHARE"|"PRINT", at}[] }
//   ReportSummary = Report without content/shares, plus lastShare?
//   ReportContent { title, generatedAt, professional:{name,profession?}, patient?:{displayName,ageYears,schoolGrade?},
//     sessionMetrics?:{sessions,answered,accuracy(0–1),byCategory:{category,accuracy}[]},
//     evolutions?:{sessionDate,planTitle?,achieved,total,record}[], planProgress?:{title,type,percent,goals:{description,status}[]}[],
//     assessments?:{templateName,completedAt,value,max,band?}[], anamnesisSummary?, synthesis? }
import api, { AI_TIMEOUT_MS } from "./client";

// ---------------------------------------------------------------- /report

/** GET /report/options → ReportOptions (static). */
export async function getReportOptions() {
  const { data } = await api.get("/report/options");
  return data;
}

/** GET /report/?studentId&limit → ReportSummary[] (createdAt desc). No cursor. */
export async function listReports({ studentId, limit } = {}) {
  const { data } = await api.get("/report/", {
    params: { studentId: studentId || undefined, limit: limit || undefined },
  });
  return Array.isArray(data) ? data : [];
}

/** GET /report/:id → Report. 404 REPORT_NOT_FOUND / STUDENT_NOT_FOUND; 403. */
export async function getReport(id) {
  const { data } = await api.get(`/report/${encodeURIComponent(id)}`);
  return data;
}

/**
 * POST /report/ { studentId, type, audience, period: { from, to }, sections } → 201 Report.
 * Waits for the AI when AI_SYNTHESIS is requested: 90 s timeout, NEVER retried automatically.
 * If the AI fails the report is still created with synthesisFailed: true.
 * 400 validation / INVALID_PERIOD / SECTION_NOT_ALLOWED / REPORT_EMPTY_PERIOD; 403; 404 STUDENT_NOT_FOUND.
 */
export async function createReport({ studentId, type, audience, period, sections }) {
  const { data } = await api.post(
    "/report/",
    { studentId, type, audience, period: { from: period.from, to: period.to }, sections },
    { timeout: AI_TIMEOUT_MS }
  );
  return data;
}

/** POST /report/:id/share { channel: "SHARE" | "PRINT" } → 200 Report (only records the event). */
export async function shareReport(id, channel) {
  const { data } = await api.post(`/report/${encodeURIComponent(id)}/share`, { channel });
  return data;
}

/** DELETE /report/:id → 204. */
export async function deleteReport(id) {
  await api.delete(`/report/${encodeURIComponent(id)}`);
}

// ---------------------------------------------------------------- patients (pickers)
// Temporary local helper until F2 publishes src/api/students.js (reported to the orchestrator).

/**
 * GET /student/?status= → own + shared patients (delivery 5). status: "ACTIVE" (server default) | "ARCHIVED" | "ALL".
 * The `educators` field is stripped (gap-e1-3 §0.10). Never filter by educatorId: the server already scopes.
 */
export async function listStudents({ status } = {}) {
  const { data } = await api.get("/student/", { params: { status: status || undefined } });
  const list = Array.isArray(data) ? data : Array.isArray(data && data.students) ? data.students : [];
  return list.map(({ educators, ...rest }) => rest);
}

/**
 * GET /task-notebook-session/student/:studentId → TaskNotebookSession[] (used by /ReportPacient).
 * Local copy until F5 publishes src/api/sessions.js (reported to the orchestrator).
 */
export async function listStudentSessions(studentId) {
  const { data } = await api.get(`/task-notebook-session/student/${encodeURIComponent(studentId)}`);
  return Array.isArray(data) ? data : [];
}

// ---------------------------------------------------------------- legacy analysis (/MainReport, /ReportPacient)
// filter = { limit } XOR { startDate, endDate } (ISO). Never both → 400 INVALID_ANALYSIS_FILTER.

function analysisParams(filter) {
  if (!filter) return {};
  if (filter.limit) return { limit: filter.limit };
  if (filter.startDate && filter.endDate) return { startDate: filter.startDate, endDate: filter.endDate };
  return {};
}

/** GET /task-notebook-session/analysis/student/:id?limit|startDate&endDate → { categories, total, sessions }. */
export async function getStudentAnalysis(studentId, filter) {
  const { data } = await api.get(`/task-notebook-session/analysis/student/${encodeURIComponent(studentId)}`, {
    params: analysisParams(filter),
  });
  return data;
}

/**
 * POST /task-notebook-session/analysis/student/:id/snapshot?limit|startDate&endDate (filter in the QUERY, no body)
 * → StudentAnalysisReport. (The old web posted to …/history with a JSON body: wrong route, gap-e1-3 §0.9.)
 */
export async function createStudentSnapshot(studentId, filter) {
  const { data } = await api.post(
    `/task-notebook-session/analysis/student/${encodeURIComponent(studentId)}/snapshot`,
    undefined,
    { params: analysisParams(filter) }
  );
  return data;
}

/** GET /task-notebook-session/analysis/student/:id/history → StudentAnalysisReport[]. */
export async function listStudentSnapshots(studentId) {
  const { data } = await api.get(`/task-notebook-session/analysis/student/${encodeURIComponent(studentId)}/history`);
  return Array.isArray(data) ? data : [];
}

/**
 * GET /task-notebook-session/analysis/student/:id/ai?limit|startDate&endDate&templateId? → { analysis: markdown }.
 * AI: 90 s, never retried automatically. Error AI_ANALYSIS_FAILED. Never persist/log the text.
 */
export async function getStudentAiAnalysis(studentId, filter, { templateId } = {}) {
  const params = analysisParams(filter);
  if (templateId) params.templateId = templateId;
  const { data } = await api.get(`/task-notebook-session/analysis/student/${encodeURIComponent(studentId)}/ai`, {
    params,
    timeout: AI_TIMEOUT_MS,
  });
  return data;
}
