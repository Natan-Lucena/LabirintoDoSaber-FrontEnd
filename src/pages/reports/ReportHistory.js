import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/Toast";
import { deleteReport, getReport, listReports, shareReport } from "../../api/reports";
import { formatDate } from "../../lib/dates";
import { shareText } from "../../lib/share";
import { audienceLabel, lastShareText, reportToText, typeLabel } from "../../features/reports/helpers";
import "../../features/reports/reports.css";

export default function ReportHistoryPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const studentId = params.get("studentId") || "";

  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    setItems(null);
    try {
      setItems(await listReports({ studentId: studentId || undefined }));
    } catch (e) {
      setError(true);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const resend = async (r) => {
    setBusyId(r.id);
    try {
      const full = await getReport(r.id);
      const result = await shareText({ title: full.content.title, text: reportToText(full) });
      if (result === "cancelled") return;
      try {
        await shareReport(r.id, "SHARE");
        setItems((cur) => (cur || []).map((x) => (x.id === r.id ? { ...x, lastShare: { channel: "SHARE", at: new Date().toISOString() } } : x)));
      } catch (e) {
        /* recording the share must not block anything */
      }
      toast.success(result === "copied" ? "Texto do relatório copiado" : "Relatório enviado");
    } catch (e) {
      toast.error("Não foi possível reenviar o relatório.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteReport(toDelete.id);
      setItems((cur) => (cur || []).filter((x) => x.id !== toDelete.id));
      toast.success("Relatório excluído");
      setToDelete(null);
    } catch (e) {
      toast.error("Não foi possível excluir o relatório.");
    } finally {
      setDeleting(false);
    }
  };

  const suffix = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
  const nameSource = items && items.length ? items.find((r) => r.audience !== "SCHOOL") || items[0] : null;
  const filterName = studentId && nameSource ? nameSource.studentName : null;

  return (
    <div className="ds-page rpt-page">
      <Navbar activePage="reports" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Histórico</h1>
            <p className="ds-page-header__subtitle">Relatórios gerados</p>
          </div>
          <div className="ds-page-header__actions">
            <Link className="ds-btn ds-btn--primary" to={`/relatorios/novo${suffix}`}>
              Novo relatório
            </Link>
          </div>
        </header>

        {studentId && filterName && (
          <div className="rpt-filter">
            <span>Mostrando só {filterName}</span>
            <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => setParams({})}>
              Ver todos
            </button>
          </div>
        )}

        {!items && !error && <LoadingState message="Carregando histórico" />}
        {error && <ErrorState message="Não foi possível carregar o histórico." onRetry={load} retryLabel="Tentar novamente" />}
        {items && items.length === 0 && (
          <EmptyState
            title="Nenhum relatório gerado ainda."
            actions={
              <Link className="ds-btn ds-btn--primary" to={`/relatorios/novo${suffix}`}>
                Novo relatório
              </Link>
            }
          />
        )}
        {items && items.length > 0 && (
          <ul className="rpt-list">
            {items.map((r) => (
              <li key={r.id} className="ds-card rpt-item">
                <div>
                  <h2 className="rpt-item__title">{typeLabel(r.type)} · {r.studentName}</h2>
                  <p className="rpt-item__line">{audienceLabel(r.audience)} · {formatDate(r.period.from)} a {formatDate(r.period.to)}</p>
                  <p className="rpt-item__line">
                    Criado em {formatDate(r.createdAt)}
                    {r.authorName ? ` por ${r.authorName}` : ""} · {lastShareText(r.lastShare)}
                  </p>
                </div>
                <div className="rpt-item__actions">
                  <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => navigate(`/relatorios/${r.id}`)}>
                    Abrir
                  </button>
                  <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" disabled={busyId === r.id} onClick={() => resend(r)}>
                    Reenviar
                  </button>
                  <button type="button" className="ds-btn ds-btn--danger-soft ds-btn--sm" onClick={() => setToDelete(r)}>
                    Excluir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <ConfirmDialog
        open={!!toDelete}
        title="Excluir relatório?"
        message={toDelete ? `O relatório de ${toDelete.studentName} será removido do histórico.` : ""}
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        tone="danger"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
