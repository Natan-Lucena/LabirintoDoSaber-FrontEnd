import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import { messageFor } from "../../api/client";
import { generateScaleInsight, getScaleApplication, getScaleTemplate } from "../../api/scales";
import { BandBadge, DEFAULT_DISCLAIMER, applicationDate, applyPath, formatNumber, isDraft } from "../../features/assessments/helpers";
import "../../features/assessments/assessments.css";

export default function ScaleResultPage() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: "loading", app: null, template: null, templateFailed: false, error: "", notFound: false });
  const [insight, setInsight] = useState({ loading: false, failed: false });
  const [showAnswers, setShowAnswers] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const load = useCallback(() => {
    let alive = true;
    setState((s) => ({ ...s, status: "loading" }));
    (async () => {
      try {
        const app = await getScaleApplication(applicationId);
        let template = null;
        let templateFailed = false;
        try {
          template = await getScaleTemplate(app.templateId);
        } catch (e) {
          templateFailed = true;
        }
        if (alive) setState({ status: "ok", app, template, templateFailed, error: "", notFound: false });
      } catch (err) {
        if (alive) {
          const e = err && err.response;
          setState({
            status: "error",
            app: null,
            template: null,
            templateFailed: false,
            error: messageFor(err, { default: "" }),
            notFound: !!e && e.status === 404,
          });
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [applicationId]);

  useEffect(() => load(), [load]);

  const makeInsight = async () => {
    setInsight({ loading: true, failed: false });
    try {
      const updated = await generateScaleInsight(applicationId);
      if (!mounted.current) return;
      setState((s) => ({ ...s, app: { ...s.app, ...updated } }));
      setInsight({ loading: false, failed: false });
    } catch (err) {
      if (mounted.current) setInsight({ loading: false, failed: true });
    }
  };

  const { app, template } = state;
  const items = template ? [...template.items].sort((a, b) => a.order - b.order) : [];
  const answerMap = {};
  if (app && app.answers) app.answers.forEach((a) => { answerMap[a.itemId] = a.value; });
  const optionLabel = (v) => {
    const o = template && template.options.find((x) => x.value === v);
    return o ? o.label : "";
  };
  const score = (app && app.score) || { subscales: [] };
  const draft = isDraft(app);
  const metaParts = app ? [app.studentName, applicationDate(app)].filter(Boolean).join(" · ") : "";

  return (
    <div className="ds-page asm-page">
      <Navbar activePage="resources" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={() => navigate("/avaliacoes")}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Resultado</h1>
            <p className="ds-page-header__subtitle">Aplicação da escala</p>
          </div>
        </header>

        {state.status === "loading" && <LoadingState message="Carregando resultado..." />}
        {state.status === "error" && (
          <ErrorState
            message={
              state.notFound
                ? state.error || "Não foi possível carregar o resultado."
                : "Não foi possível carregar o resultado."
            }
            onRetry={state.notFound ? undefined : load}
            secondaryAction={state.notFound ? { label: "Avaliações", onClick: () => navigate("/avaliacoes") } : undefined}
          />
        )}

        {state.status === "ok" && app && (
          <div className="ds-stack">
            <section className="ds-card asm-score" aria-label="Resultado">
              <h2 className="asm-row__title">{app.templateName}</h2>
              <p className="asm-score__sub">{metaParts}{draft || score.partial ? " · Rascunho" : ""}</p>
              <p className="asm-score__value">Escore total: {formatNumber(score.value)} de {formatNumber(score.max)}</p>
              <BandBadge band={score.band} partial={score.partial} />
              {draft && (
                <button type="button" className="ds-btn ds-btn--primary" onClick={() => navigate(applyPath(app))}>
                  Continuar aplicação
                </button>
              )}
            </section>

            {score.subscales && score.subscales.length > 0 && (
              <section className="ds-section" aria-labelledby="asm-subs">
                <h2 className="ds-section-title" id="asm-subs">Subescalas</h2>
                <ul className="asm-list">
                  {score.subscales.map((s) => (
                    <li key={s.code} className="ds-card asm-row">
                      <div className="asm-row__main">
                        <p className="asm-row__title">{s.name}</p>
                        <p className="asm-row__meta">{formatNumber(s.value)} de {formatNumber(s.max)}</p>
                      </div>
                      <BandBadge band={s.band} partial={score.partial} />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="ds-section" aria-labelledby="asm-ins">
              <h2 className="ds-section-title" id="asm-ins">Insight</h2>
              <div className="ds-card asm-insight">
                {app.insight && app.insight.text && (
                  <>
                    {app.insight.preliminary && <p className="asm-insight__label">Insight preliminar</p>}
                    <p className="asm-insight__text">{app.insight.text}</p>
                  </>
                )}
                {insight.loading && <LoadingState message="Gerando insight..." />}
                {insight.failed && !insight.loading && (
                  <p className="asm-error" role="alert">
                    <span>Não foi possível gerar o insight. Tente novamente.</span>
                  </p>
                )}
                {!insight.loading && (
                  <button type="button" className="ds-btn ds-btn--secondary" onClick={makeInsight}>
                    {insight.failed
                      ? "Tentar novamente"
                      : app.insight && app.insight.text
                      ? "Gerar insight de novo"
                      : "Gerar insight"}
                  </button>
                )}
              </div>
            </section>

            <p className="asm-note">{app.disclaimer || DEFAULT_DISCLAIMER}</p>

            <section className="ds-card asm-insight" aria-label="Respostas">
              <button
                type="button"
                className="ds-btn ds-btn--ghost"
                aria-expanded={showAnswers}
                aria-controls="asm-answers"
                onClick={() => setShowAnswers((v) => !v)}
              >
                {showAnswers ? "Ocultar respostas" : `Ver respostas (${(app.answers || []).length})`}
              </button>
              {showAnswers && (
                <div id="asm-answers">
                  {state.templateFailed ? (
                    <p className="asm-error" role="alert">Não foi possível carregar o texto das perguntas.</p>
                  ) : (
                    <ol className="asm-answers">
                      {items.map((it, i) => (
                        <li key={it.id}>
                          <p className="asm-answers__q">{i + 1}. {it.text}</p>
                          <p className="asm-answers__a">
                            {answerMap[it.id] !== undefined ? optionLabel(answerMap[it.id]) : "Sem resposta"}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </section>
            <Link className="ds-link" to="/avaliacoes">Avaliações</Link>
          </div>
        )}
      </main>
    </div>
  );
}
