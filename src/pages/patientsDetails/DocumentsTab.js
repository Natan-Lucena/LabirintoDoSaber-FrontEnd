import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { pdf } from "@react-pdf/renderer";
import ReportPDF from "../mainReport/ReportPDF.js";
import api, { getApiError } from "../../api/client";
import { uploadStudentDocument } from "../../api/students";
import { useToast } from "../../components/ui/Toast";
import docIcon from "../../assets/images/relatorio-icon.png";
import attachmentIcon from "../../assets/images/icon-documento.png";
import uploadIcon from "../../assets/images/iconUpload.png";
import { formatDateUtc, formatLongDate } from "./helpers";

const enc = encodeURIComponent;

const UPLOAD_ERRORS = {
  FILE_REQUIRED: "Nenhum arquivo foi selecionado.",
  "THIS FILE IS TO LARGE": "O arquivo excede o limite de 10 MB.",
  STUDENT_NOT_ASSIGNED_TO_CURRENT_EDUCATOR: "Só quem cadastrou o paciente pode anexar documentos.",
  STUDENT_NOT_FOUND: "Aluno não encontrado.",
  EDUCATOR_NOT_FOUND: "Educador não encontrado.",
};

function snapshotToAnalysisData(snapshot) {
  const categoriesObj = {};
  (snapshot.categories || []).forEach((c) => {
    categoriesObj[c.category.toLowerCase()] = c;
  });
  return {
    categories: categoriesObj,
    total: {
      total: snapshot.totalQuestions || 0,
      correct: snapshot.totalCorrect || 0,
      accuracy: snapshot.accuracy || 0,
    },
  };
}

function AnalysisReportCard({ report, onDownload, downloading }) {
  const pct = Math.round((report.accuracy || 0) * 100);
  return (
    <div className="ad-doc ad-doc--report">
      <img src={docIcon} alt="" className="ad-doc__icon" />
      <div className="ad-doc__info">
        <div className="ad-doc__title-row">
          <strong className="ad-doc__title">Relatório Pedagógico</strong>
          <span className="ad-doc__badge ad-doc__badge--report">Gerado</span>
        </div>
        <small className="ad-doc__date">{formatDateUtc(report.generatedAt)}</small>
      </div>
      <span className="ad-doc__accuracy">{pct}% acertos • {report.totalQuestions || 0} questões</span>
      <button
        type="button"
        className="ad-doc__download ad-doc__download--report"
        onClick={() => onDownload(report)}
        disabled={downloading}
        title="Baixar PDF"
        aria-label="Baixar PDF"
      >
        {downloading ? "…" : "↓"}
      </button>
    </div>
  );
}

function AttachedDocumentCard({ doc }) {
  return (
    <div className="ad-doc ad-doc--attachment">
      <img src={attachmentIcon} alt="" className="ad-doc__icon" />
      <div className="ad-doc__info">
        <div className="ad-doc__title-row">
          <strong className="ad-doc__title">{doc.name}</strong>
          <span className="ad-doc__badge ad-doc__badge--attachment">Anexado</span>
        </div>
        <small className="ad-doc__date">Anexado em {formatLongDate(doc.uploadedAt)}</small>
      </div>
      <a
        href={doc.url}
        target="_blank"
        rel="noopener noreferrer"
        className="ad-doc__download ad-doc__download--attachment"
        title="Abrir documento"
        aria-label="Abrir documento"
      >
        ↓
      </a>
    </div>
  );
}

export default function DocumentsTab({
  student,
  studentId,
  canManageDocuments,
  analysisHistory,
  onStudentUpdated,
  onOwnerOnlyDenied,
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [downloadingId, setDownloadingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef(null);
  const attached = Array.isArray(student.documents) ? student.documents : [];

  const handleGerarRelatorio = () => {
    navigate("/MainReport", { state: { preSelectedStudentId: studentId } });
  };

  const handleDownloadReport = async (report) => {
    if (downloadingId) return;
    setDownloadingId(report.id);
    try {
      const { data: fresh } = await api.get(`/task-notebook-session/analysis/student/${enc(studentId)}`);
      const sessionsData = Array.isArray(fresh && fresh.sessions) ? fresh.sessions : [];

      let anamneseData = null;
      try {
        const templateId = localStorage.getItem(`anamnese_template_${studentId}`);
        if (templateId) {
          const [templateRes, responsesRes] = await Promise.all([
            api.get(`/anamnese/templates/${enc(templateId)}`),
            api.get(`/anamnese/responses/student/${enc(studentId)}`),
          ]);
          const responses = Array.isArray(responsesRes.data) ? responsesRes.data : [];
          const response = responses.find((r) => r.templateId === templateId) || null;
          anamneseData = { template: templateRes.data, response };
        }
      } catch (err) {
        // The PDF is still generated without the anamnese block.
      }

      const blob = await pdf(
        <ReportPDF
          student={student}
          analysisData={snapshotToAnalysisData(report)}
          sessions={sessionsData}
          includeMetrics={true}
          includeObservations={true}
          includeAnamnese={!!anamneseData}
          anamneseData={anamneseData}
        />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Relatorio_${student.name || "aluno"}_${formatDateUtc(report.generatedAt)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error("Não foi possível gerar o PDF.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const updated = await uploadStudentDocument(studentId, file);
      onStudentUpdated(updated);
    } catch (err) {
      const e2 = getApiError(err);
      if (e2.status === 403 && e2.code === "UNAUTHORIZED") {
        toast.error("Só quem cadastrou o paciente pode fazer isso.");
        onOwnerOnlyDenied();
      } else {
        toast.error(UPLOAD_ERRORS[e2.code] || "Não foi possível anexar o documento. Tente novamente.");
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="ds-card ad-panel">
      <div className="ad-doc-header">
        <h3 className="ad-section-title">Documentos do Aluno</h3>
        <div className="ad-doc-header__actions">
          <button type="button" className="ad-doc-btn ad-doc-btn--report" onClick={handleGerarRelatorio}>
            <img src={docIcon} alt="" className="ad-doc-btn__icon" />
            Gerar Relatório
          </button>
          {canManageDocuments && (
            <>
              <button
                type="button"
                className="ad-doc-btn ad-doc-btn--attach"
                onClick={() => !uploading && inputRef.current && inputRef.current.click()}
                disabled={uploading}
              >
                <img src={uploadIcon} alt="" className="ad-doc-btn__icon" />
                {uploading ? "Enviando..." : "Anexar Documento"}
              </button>
              <input
                type="file"
                ref={inputRef}
                onChange={handleFileChange}
                className="ad-hidden-input"
                aria-label="Selecionar documento"
                tabIndex={-1}
              />
            </>
          )}
        </div>
      </div>

      <section className="ad-subsection">
        <h4 className="ad-subsection-title">Relatórios Gerados</h4>
        {analysisHistory.length === 0 ? (
          <p className="ad-empty">Nenhum relatório gerado ainda. Clique em "Gerar Relatório" para criar o primeiro.</p>
        ) : (
          <div className="ad-doc-list">
            {analysisHistory.map((report) => (
              <AnalysisReportCard
                key={report.id}
                report={report}
                onDownload={handleDownloadReport}
                downloading={downloadingId === report.id}
              />
            ))}
          </div>
        )}
      </section>

      <section className="ad-subsection">
        <h4 className="ad-subsection-title">Documentos Anexados</h4>
        {attached.length === 0 ? (
          <p className="ad-empty">
            {canManageDocuments
              ? 'Nenhum documento anexado ainda. Clique em "Anexar Documento" para adicionar o primeiro.'
              : "Nenhum documento anexado."}
          </p>
        ) : (
          <div className="ad-doc-list">
            {attached.map((doc) => (
              <AttachedDocumentCard key={doc.id} doc={doc} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
