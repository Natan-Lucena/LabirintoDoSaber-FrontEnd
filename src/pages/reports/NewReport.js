import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import { createReport, getReportOptions, listStudents } from "../../api/reports";
import { getApiError, messageFor } from "../../api/client";
import { addDaysDateOnly, formatDate, todayDateOnly } from "../../lib/dates";
import { defaultSectionsFor, joinAnd, validatePeriod } from "../../features/reports/helpers";
import "../../features/reports/reports.css";

export default function NewReportPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const prefillStudent = params.get("studentId") || "";

  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState(false);
  const [students, setStudents] = useState([]);

  const [studentId, setStudentId] = useState(prefillStudent);
  const [type, setType] = useState("");
  const [audience, setAudience] = useState("PROFESSIONAL");
  const [period, setPeriod] = useState("90d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [sections, setSections] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    setOptionsError(false);
    setOptions(null);
    try {
      const [opts, list] = await Promise.all([
        getReportOptions(),
        listStudents({ status: "ALL" }).catch(() => []),
      ]);
      setOptions(opts);
      setStudents(list);
      const firstType = opts.types && opts.types[0] ? opts.types[0].type : "";
      setType(firstType);
      const aud = (opts.audiences || []).some((a) => a.audience === "PROFESSIONAL")
        ? "PROFESSIONAL"
        : opts.audiences[0] && opts.audiences[0].audience;
      setAudience(aud);
      setSections(defaultSectionsFor(opts, firstType, aud));
    } catch (e) {
      setOptionsError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sortedStudents = useMemo(
    () => [...students].sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "pt-BR")),
    [students]
  );

  const changeType = (t) => {
    setType(t);
    setSections(defaultSectionsFor(options, t, audience));
  };
  const changeAudience = (a) => {
    setAudience(a);
    setSections(defaultSectionsFor(options, type, a));
  };

  const range = useMemo(() => {
    if (period === "custom") return { from: customFrom, to: customTo };
    const p = options && options.periods.find((x) => x.key === period);
    if (!p) return { from: "", to: "" };
    const today = todayDateOnly();
    return { from: addDaysDateOnly(today, -p.days), to: today };
  }, [period, customFrom, customTo, options]);

  const currentType = options && options.types.find((t) => t.type === type);
  const orderedAllowed = useMemo(() => {
    if (!options || !currentType) return [];
    return options.sections.filter((s) => currentType.allowedSections.includes(s.section));
  }, [options, currentType]);

  const sensitiveChecked = useMemo(() => {
    if (!options || (audience !== "FAMILY" && audience !== "SCHOOL")) return [];
    return options.sections.filter((s) => s.sensitive && sections.includes(s.section)).map((s) => s.label);
  }, [options, audience, sections]);

  const toggleSection = (s) =>
    setSections((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  const periodError =
    period === "custom" && errors.period ? errors.period : errors.periodServer || null;

  const submit = async (e) => {
    e.preventDefault();
    if (generating || !options) return;
    const next = {};
    if (!studentId) next.student = "Escolha o paciente.";
    if (period === "custom") {
      const pe = validatePeriod(customFrom, customTo, options.maxPeriodDays);
      if (pe) next.period = pe;
    }
    setErrors(next);
    setSubmitError(null);
    if (Object.keys(next).length) return;

    setGenerating(true);
    try {
      const ordered = options.sections.map((s) => s.section).filter((s) => sections.includes(s));
      const report = await createReport({
        studentId,
        type,
        audience,
        period: { from: range.from, to: range.to },
        sections: ordered,
      });
      navigate(`/relatorios/${report.id}`);
    } catch (err) {
      const info = getApiError(err);
      setSubmitError({
        message: messageFor(err),
        fields: info.fieldErrors && typeof info.fieldErrors === "object" ? info.fieldErrors : null,
      });
      setGenerating(false);
    }
  };

  const historyHref = `/relatorios/historico${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ""}`;

  return (
    <div className="ds-page rpt-page">
      <Navbar activePage="reports" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Novo relatório</h1>
            <p className="ds-page-header__subtitle">Configurar documento</p>
          </div>
          <div className="ds-page-header__actions">
            <Link className="ds-btn ds-btn--secondary" to={historyHref}>
              Histórico
            </Link>
          </div>
        </header>

        {!options && !optionsError && <LoadingState message="Carregando opções" />}
        {optionsError && (
          <ErrorState message="Não foi possível carregar as opções do relatório." onRetry={load} retryLabel="Tentar novamente" />
        )}

        {options && (
          <form className="rpt-form" onSubmit={submit} noValidate>
            <p className="rpt-note">Relatórios seguros por padrão: o documento traz apenas sínteses, sem as respostas brutas.</p>
            <p className="rpt-secondary-note">
              Precisa do PDF de desempenho por sessões? Use a <Link className="ds-link" to="/MainReport">Análise de desempenho</Link>.
            </p>

            <fieldset disabled={generating} className="rpt-form">
              <div className="ds-field">
                <label className="ds-label" htmlFor="rpt-student">Paciente</label>
                <select
                  id="rpt-student"
                  className="ds-select"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  aria-invalid={errors.student ? "true" : undefined}
                  aria-describedby={errors.student ? "rpt-student-err" : undefined}
                >
                  <option value="">Selecione o paciente</option>
                  {sortedStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.archived || s.status === "ARCHIVED" || s.archivedAt ? " (arquivado)" : ""}
                    </option>
                  ))}
                </select>
                {errors.student && <p className="ds-field__error" id="rpt-student-err">{errors.student}</p>}
              </div>

              <fieldset>
                <legend className="rpt-legend">Tipo</legend>
                <div className="rpt-types">
                  {options.types.map((t) => (
                    <label key={t.type} className={`rpt-type${t.type === type ? " is-selected" : ""}`}>
                      <input type="radio" name="rpt-type" value={t.type} checked={t.type === type} onChange={() => changeType(t.type)} />
                      <span>
                        <span className="rpt-type__label">{t.label}</span>
                        <span className="rpt-type__desc">{t.description}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className="rpt-legend">Destinatário</legend>
                <div className="rpt-chips">
                  {options.audiences.map((a) => (
                    <label key={a.audience}>
                      <input type="radio" name="rpt-audience" checked={a.audience === audience} onChange={() => changeAudience(a.audience)} />
                      <span className={`ds-chip${a.audience === audience ? " is-active" : ""}`}>{a.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {audience === "SCHOOL" && (
                <div className="rpt-note">
                  <strong className="rpt-note__title">Relatório para a escola</strong>
                  Textos livres (evoluções, observações) vão como foram escritos; revise antes de enviar.
                </div>
              )}

              <fieldset>
                <legend className="rpt-legend">Período</legend>
                <div className="rpt-chips">
                  {options.periods.map((p) => (
                    <label key={p.key}>
                      <input type="radio" name="rpt-period" checked={period === p.key} onChange={() => { setPeriod(p.key); setErrors((x) => ({ ...x, period: null })); }} />
                      <span className={`ds-chip${period === p.key ? " is-active" : ""}`}>{p.label}</span>
                    </label>
                  ))}
                  <label>
                    <input type="radio" name="rpt-period" checked={period === "custom"} onChange={() => setPeriod("custom")} />
                    <span className={`ds-chip${period === "custom" ? " is-active" : ""}`}>Personalizado</span>
                  </label>
                </div>
                {period === "custom" && (
                  <div className="rpt-dates">
                    <div className="ds-field">
                      <label className="ds-label" htmlFor="rpt-from">Data inicial</label>
                      <input id="rpt-from" type="date" className="ds-input" value={customFrom} max={todayDateOnly()} onChange={(e) => setCustomFrom(e.target.value)} aria-invalid={errors.period ? "true" : undefined} />
                    </div>
                    <div className="ds-field">
                      <label className="ds-label" htmlFor="rpt-to">Data final</label>
                      <input id="rpt-to" type="date" className="ds-input" value={customTo} max={todayDateOnly()} onChange={(e) => setCustomTo(e.target.value)} aria-invalid={errors.period ? "true" : undefined} />
                    </div>
                  </div>
                )}
                {periodError && <p className="ds-field__error" role="alert">{periodError}</p>}
                {range.from && range.to && (
                  <p className="rpt-range">{formatDate(range.from)} a {formatDate(range.to)}</p>
                )}
              </fieldset>

              <fieldset>
                <legend className="rpt-legend">Incluir no documento</legend>
                <div className="rpt-sections">
                  {orderedAllowed.map((s) => (
                    <label key={s.section} className={`rpt-check${sections.includes(s.section) ? " is-checked" : ""}`}>
                      <input type="checkbox" checked={sections.includes(s.section)} onChange={() => toggleSection(s.section)} />
                      <span>{s.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {sensitiveChecked.length > 0 && (
                <p className="rpt-note rpt-note--warning" role="status">
                  Atenção: {joinAnd(sensitiveChecked)} traz informação sensível e vai para {audience === "FAMILY" ? "a família" : "a escola"}.
                </p>
              )}
            </fieldset>

            {generating && (
              <p className="rpt-busy" role="status" aria-live="polite">
                Gerando o relatório (pode levar até 90 segundos)
              </p>
            )}
            {submitError && (
              <div className="rpt-note rpt-note--danger" role="alert">
                <span>{submitError.message}</span>
                {submitError.fields && (
                  <ul>
                    {Object.entries(submitError.fields).map(([k, v]) => (
                      <li key={k}>{Array.isArray(v) ? v.join(" ") : String(v)}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="ds-action-bar">
              <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg" disabled={generating || sections.length === 0}>
                Gerar relatório
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
