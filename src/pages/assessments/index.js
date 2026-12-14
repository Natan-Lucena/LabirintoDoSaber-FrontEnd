import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { listScaleTemplates, listScaleApplications } from "../../api/scales";
import { listStudents } from "../../api/reports";
import { ageRangeLabel, applicationDate, applyPath, BandBadge, isDraft, resultPath, respondentLabel } from "../../features/assessments/helpers";
import "../../features/assessments/assessments.css";

export default function AssessmentsHubPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const studentId = params.get("studentId") || "";
  const [state, setState] = useState({ status: "loading", templates: [], apps: [] });
  const [studentName, setStudentName] = useState("");
  const catalogRef = useRef(null);

  const load = useCallback(() => {
    let alive = true;
    setState((s) => ({ ...s, status: "loading" }));
    Promise.all([listScaleTemplates(), listScaleApplications({ studentId })])
      .then(([templates, apps]) => alive && setState({ status: "ok", templates, apps }))
      .catch(() => alive && setState({ status: "error", templates: [], apps: [] }));
    return () => {
      alive = false;
    };
  }, [studentId]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    if (!studentId) {
      setStudentName("");
      return undefined;
    }
    const fromApps = state.apps.find((a) => a.studentId === studentId);
    if (fromApps) {
      setStudentName(fromApps.studentName);
      return undefined;
    }
    if (state.status === "loading") return undefined;
    let alive = true;
    listStudents({ status: "ALL" })
      .then((list) => {
        const s = list.find((x) => x.id === studentId);
        if (alive && s) setStudentName(s.name);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [studentId, state.apps, state.status]);

  const goApply = (t) =>
    navigate(`/avaliacoes/aplicar/${encodeURIComponent(t.id)}${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ""}`);

  const scrollToCatalog = () => {
    const el = catalogRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.focus({ preventScroll: true });
  };

  return (
    <div className="ds-page asm-page">
      <Navbar activePage="resources" />
      <main className="ds-container">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={() => navigate(-1)}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Avaliações</h1>
            <p className="ds-page-header__subtitle">Escalas e aplicações</p>
          </div>
        </header>

        {studentId && (
          <div className="ds-card asm-filter">
            <p className="asm-filter__text">Mostrando só {studentName || "o paciente selecionado"}</p>
            <button type="button" className="ds-btn ds-btn--secondary" onClick={() => setParams({}, { replace: true })}>
              Ver todos
            </button>
          </div>
        )}

        {state.status === "loading" && <LoadingState message="Carregando avaliações..." />}
        {state.status === "error" && (
          <ErrorState message="Não foi possível carregar as avaliações." onRetry={load} />
        )}

        {state.status === "ok" && (
          <>
            <div className="ds-card ds-card--tint asm-hero">
              <div>
                <h2 className="asm-hero__title">Nova aplicação</h2>
                <p className="asm-hero__text">Aplique uma escala validada e acompanhe o resultado do paciente.</p>
              </div>
              <button type="button" className="ds-btn ds-btn--primary" onClick={scrollToCatalog}>
                Escolher escala
              </button>
            </div>

            <section className="ds-section" aria-labelledby="asm-catalog">
              <h2 className="ds-section-title" id="asm-catalog" ref={catalogRef} tabIndex={-1}>
                Modelos disponíveis
              </h2>
              {state.templates.length === 0 ? (
                <EmptyState title="Nenhuma escala disponível no momento" />
              ) : (
                <div className="ds-grid">
                  {state.templates.map((t) => (
                    <article key={t.id} className="ds-card asm-template">
                      <h3 className="asm-template__name">{t.name}</h3>
                      <p className="asm-template__desc">{t.description}</p>
                      <p className="asm-template__meta">
                        {t.itemCount} itens · {t.estimatedMinutes} min
                      </p>
                      <p className="asm-template__small">
                        {[respondentLabel(t.respondent), ageRangeLabel(t.ageRange)].filter(Boolean).join(" · ")}
                      </p>
                      <button type="button" className="ds-btn ds-btn--primary" onClick={() => goApply(t)}>
                        Aplicar escala
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="ds-section" aria-labelledby="asm-recent">
              <h2 className="ds-section-title" id="asm-recent">Aplicações recentes</h2>
              {state.apps.length === 0 ? (
                <EmptyState title="Nenhuma aplicação ainda" />
              ) : (
                <ul className="asm-list">
                  {state.apps.map((app) => {
                    const draft = isDraft(app);
                    const open = () => navigate(draft ? applyPath(app) : resultPath(app));
                    return (
                      <li key={app.id} className="ds-card asm-row">
                        <div className="asm-row__main">
                          <p className="asm-row__title">{app.studentName}</p>
                          <p className="asm-row__meta">
                            {[app.templateName, applicationDate(app), draft ? "Rascunho" : null].filter(Boolean).join(" · ")}
                          </p>
                          <BandBadge band={app.score && app.score.band} partial={app.score && app.score.partial} />
                        </div>
                        {draft ? (
                          <button type="button" className="ds-btn ds-btn--primary asm-row__action" onClick={open}>
                            Continuar
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="ds-btn ds-btn--secondary asm-row__action"
                            onClick={open}
                            aria-label={`Ver resultado de ${app.studentName}`}
                          >
                            Ver resultado
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
