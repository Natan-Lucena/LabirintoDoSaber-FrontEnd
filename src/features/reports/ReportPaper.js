import React from "react";
import { formatDate, formatDateTime } from "../../lib/dates";
import { CATEGORY_LABELS, GOAL_STATUS_LABELS, labelFrom } from "../../lib/labels";
import "./reports.css";

const pct = (f) => `${Math.round((Number(f) || 0) * 100)}%`;

function Section({ title, children }) {
  return (
    <section className="rpt-paper__section ds-print-avoid-break">
      <h3 className="rpt-paper__h">{title}</h3>
      {children}
    </section>
  );
}

/** The document. Only renders the sections present in `report.content`. All text goes through React (escaped). */
export default function ReportPaper({ report }) {
  const c = report.content || {};
  const m = c.sessionMetrics;
  const synthParagraphs = c.synthesis ? c.synthesis.split(/\n+/).filter((p) => p.trim()) : [];

  return (
    <article className="rpt-paper" aria-label="Documento do relatório">
      <header className="rpt-paper__header">
        <h2 className="rpt-paper__title">{c.title}</h2>
        <p className="rpt-paper__meta">
          {report.studentName} · {formatDate(report.period.from)} a {formatDate(report.period.to)}
        </p>
        {c.professional && (
          <p className="rpt-paper__meta">
            {c.professional.name}
            {c.professional.profession ? ` · ${c.professional.profession}` : ""}
          </p>
        )}
      </header>

      {c.patient && (
        <Section title="Dados do paciente">
          <p className="rpt-paper__p">
            {c.patient.displayName} · {c.patient.ageYears} anos
          </p>
        </Section>
      )}

      {m && (
        <Section title="Desempenho nas sessões">
          <p className="rpt-paper__p">
            {m.sessions} sessões · {m.answered} respostas · acerto geral {pct(m.accuracy)}
          </p>
          {(m.byCategory || []).length > 0 && (
            <ul className="rpt-paper__list">
              {m.byCategory.map((k) => (
                <li key={k.category}>
                  {labelFrom(CATEGORY_LABELS, k.category, k.category)}: <strong>{pct(k.accuracy)}</strong>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {c.evolutions && (
        <Section title="Evolução das sessões">
          {c.evolutions.length === 0 && <p className="rpt-paper__empty">Sem evoluções no período.</p>}
          {c.evolutions.map((e, i) => (
            <div key={`${e.sessionDate}-${i}`} className="rpt-paper__item ds-print-avoid-break">
              <p className="rpt-paper__item-title">
                {formatDate(e.sessionDate)}
                {e.planTitle ? ` · ${e.planTitle}` : ""} · {e.achieved} de {e.total} metas
              </p>
              {e.record && <p className="rpt-paper__record">{e.record}</p>}
            </div>
          ))}
        </Section>
      )}

      {c.planProgress && (
        <Section title="Progresso dos planos">
          {c.planProgress.length === 0 && <p className="rpt-paper__empty">Sem planos no período.</p>}
          {c.planProgress.map((p, i) => (
            <div key={`${p.title}-${i}`} className="rpt-paper__item ds-print-avoid-break">
              <p className="rpt-paper__item-title">
                {p.title} ({p.type}) · {p.percent}%
              </p>
              <div className="rpt-paper__bar" role="img" aria-label={`${p.percent}%`}>
                <span style={{ width: `${Math.max(0, Math.min(100, p.percent))}%` }} />
              </div>
              {(p.goals || []).length > 0 && (
                <ul className="rpt-paper__list rpt-paper__list--goals">
                  {p.goals.map((g, j) => (
                    <li key={j}>
                      {g.description} · {labelFrom(GOAL_STATUS_LABELS, g.status, g.status)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </Section>
      )}

      {c.assessments && (
        <Section title="Avaliações">
          {c.assessments.length === 0 && <p className="rpt-paper__empty">Sem avaliações no período.</p>}
          {c.assessments.map((a, i) => (
            <div key={`${a.templateName}-${i}`} className="rpt-paper__item ds-print-avoid-break">
              <p className="rpt-paper__item-title">
                {a.templateName} · {formatDate(a.completedAt)}
              </p>
              <p className="rpt-paper__p">
                {a.value} de {a.max}
                {a.band ? ` · ${a.band}` : ""}
              </p>
            </div>
          ))}
        </Section>
      )}

      {c.anamnesisSummary && (
        <Section title="Resumo da anamnese">
          <p className="rpt-paper__record">{c.anamnesisSummary}</p>
        </Section>
      )}

      {synthParagraphs.length > 0 && (
        <Section title="Síntese">
          {synthParagraphs.map((p, i) => (
            <p key={i} className="rpt-paper__p">
              {p}
            </p>
          ))}
        </Section>
      )}

      {c.generatedAt && (
        <p className="rpt-paper__footer ds-print-only">
          Gerado em {formatDateTime(c.generatedAt)} · Labirinto do Saber
        </p>
      )}
    </article>
  );
}
