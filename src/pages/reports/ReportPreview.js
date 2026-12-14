import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/Toast";
import { deleteReport, getReport, shareReport } from "../../api/reports";
import { getApiError, messageFor } from "../../api/client";
import { formatDate } from "../../lib/dates";
import { downloadBlob, printPage, shareText } from "../../lib/share";
import ReportPaper from "../../features/reports/ReportPaper";
import { audienceLabel, reportToText, typeLabel } from "../../features/reports/helpers";
import "../../features/reports/reports.css";

export default function ReportPreviewPage() {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null); // { notFound, message }
  const [actionError, setActionError] = useState(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    setReport(null);
    try {
      setReport(await getReport(reportId));
    } catch (e) {
      const info = getApiError(e);
      setError({ notFound: info.status === 404, message: messageFor(e, { 404: "Relatório não encontrado." }) });
    }
  }, [reportId]);

  useEffect(() => {
    load();
  }, [load]);

  const record = async (channel) => {
    try {
      await shareReport(reportId, channel);
    } catch (e) {
      /* a failure to record the share never blocks the user */
    }
  };

  const print = async () => {
    setActionError(null);
    try {
      await Promise.resolve(printPage());
    } catch (e) {
      setActionError("Não foi possível gerar o PDF.");
      return;
    }
    record("PRINT");
  };

  const send = async () => {
    setActionError(null);
    const text = reportToText(report);
    const title = report.content.title;
    try {
      const result = await shareText({ title, text });
      if (result === "cancelled") return;
      await record("SHARE");
      toast.success(result === "copied" ? "Texto do relatório copiado" : "Relatório enviado");
    } catch (e) {
      try {
        downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), "relatorio.txt");
        await record("SHARE");
      } catch (e2) {
        setActionError("Não foi possível gerar o PDF.");
      }
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteReport(reportId);
      toast.success("Relatório excluído");
      navigate("/relatorios/historico", { replace: true });
    } catch (e) {
      toast.error("Não foi possível excluir o relatório.");
      setDeleting(false);
      setConfirmDel(false);
    }
  };

  const goHistory = () => navigate("/relatorios/historico");

  return (
    <div className="ds-page rpt-page">
      <Navbar activePage="reports" />
      <main className="ds-container">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={goHistory}>
              <BackChevronIcon />
              <span>Histórico</span>
            </button>
            <h1 className="ds-page-header__title">Relatório</h1>
            {report && <p className="ds-page-header__subtitle">{report.studentName}</p>}
          </div>
        </header>

        {!report && !error && <LoadingState message="Carregando relatório..." />}
        {error && error.notFound && (
          <EmptyState
            title="Relatório não encontrado."
            actions={
              <button type="button" className="ds-btn ds-btn--primary" onClick={goHistory}>
                Ver histórico
              </button>
            }
          />
        )}
        {error && !error.notFound && <ErrorState message={error.message} onRetry={load} retryLabel="Tentar novamente" />}

        {report && (
          <>
            <section className="ds-card rpt-panel ds-no-print">
              <h2 className="rpt-panel__title">Relatório pronto</h2>
              <p className="rpt-panel__meta">{report.content.title}</p>
              <p className="rpt-panel__meta">
                {typeLabel(report.type)} · {audienceLabel(report.audience)} · Criado em {formatDate(report.createdAt)}
                {report.authorName ? ` por ${report.authorName}` : ""}
              </p>
              {report.synthesisFailed && (
                <p className="rpt-note rpt-note--warning" role="status">
                  Síntese da IA indisponível. O relatório foi criado sem ela.
                </p>
              )}
              {actionError && <p className="rpt-note rpt-note--danger" role="alert">{actionError}</p>}
              <div className="rpt-item__actions">
                <button type="button" className="ds-btn ds-btn--primary" onClick={print}>
                  Imprimir
                </button>
                <button type="button" className="ds-btn ds-btn--secondary" onClick={send}>
                  Enviar
                </button>
                <button type="button" className="ds-btn ds-btn--danger-soft" onClick={() => setConfirmDel(true)}>
                  Excluir
                </button>
              </div>
            </section>
            <ReportPaper report={report} />
          </>
        )}
      </main>
      <ConfirmDialog
        open={confirmDel}
        title="Excluir relatório?"
        message={report ? `O relatório de ${report.studentName} será removido do histórico.` : ""}
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        tone="danger"
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setConfirmDel(false)}
      />
    </div>
  );
}
