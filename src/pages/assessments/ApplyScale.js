import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import Avatar from "../../components/ui/Avatar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { messageFor } from "../../api/client";
import {
  completeScaleApplication,
  createScaleApplication,
  deleteScaleApplication,
  draftIdFromError,
  generateScaleInsight,
  getScaleApplication,
  getScaleTemplate,
  missingItemIdsFromError,
  saveScaleAnswers,
} from "../../api/scales";
import { listStudents } from "../../api/reports";
import { BandBadge, DEFAULT_DISCLAIMER, formatNumber, normalizeText } from "../../features/assessments/helpers";
import "../../features/assessments/assessments.css";

function StudentPicker({ onStart }) {
  const navigate = useNavigate();
  const [state, setState] = useState({ status: "loading", list: [] });
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");

  const load = useCallback(() => {
    let alive = true;
    setState({ status: "loading", list: [] });
    listStudents()
      .then((list) => alive && setState({ status: "ok", list }))
      .catch(() => alive && setState({ status: "error", list: [] }));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => load(), [load]);

  const filtered = state.list.filter((s) => normalizeText(s.name).includes(normalizeText(query.trim())));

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
            <h1 className="ds-page-header__title">Aplicar escala</h1>
            <p className="ds-page-header__subtitle">Avaliações</p>
          </div>
        </header>
        <section className="ds-section" aria-labelledby="asm-pick-title">
          <h2 className="ds-section-title" id="asm-pick-title">Escolha o paciente</h2>
          <p className="asm-note">Selecione quem vai responder a esta escala.</p>
          <div className="ds-field" style={{ marginTop: "var(--space-3)" }}>
            <label className="ds-label" htmlFor="asm-search">Buscar paciente</label>
            <input
              id="asm-search"
              type="search"
              className="ds-input ds-input--lg"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
          </div>
          {state.status === "loading" && <LoadingState message="Carregando pacientes..." />}
          {state.status === "error" && (
            <ErrorState message="Não foi possível carregar os pacientes." onRetry={load} />
          )}
          {state.status === "ok" && filtered.length === 0 && <EmptyState title="Nenhum paciente encontrado." />}
          {state.status === "ok" && filtered.length > 0 && (
            <ul className="asm-picker" role="radiogroup" aria-label="Pacientes">
              {filtered.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected === s.id}
                    className="asm-picker__item"
                    onClick={() => setSelected(s.id)}
                  >
                    <Avatar src={s.photo || s.photoUrl} name={s.name} size={40} />
                    <span>
                      <span className="asm-picker__name">{s.name}</span>
                      {s.age != null && <span className="asm-picker__age">{s.age} anos</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="ds-action-bar">
            <button
              type="button"
              className="ds-btn ds-btn--primary ds-btn--lg"
              disabled={!selected}
              onClick={() => onStart(selected)}
            >
              Começar escala
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

function firstUnansweredIndex(items, answers) {
  const answered = new Set(answers.map((a) => a.itemId));
  const idx = items.findIndex((it) => !answered.has(it.id));
  return idx;
}

function ScaleFlow({ application: initialApp, template }) {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const items = useMemo(() => [...template.items].sort((a, b) => a.order - b.order), [template]);
  const [app, setApp] = useState(initialApp);
  const [idx, setIdx] = useState(() => {
    const i = firstUnansweredIndex(items, initialApp.answers || []);
    return i === -1 ? items.length : i;
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null); // { message, value }
  const [notice, setNotice] = useState("");
  const [insight, setInsight] = useState({ loading: false, failed: false });
  const [completing, setCompleting] = useState(false);
  const finished = idx >= items.length;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const answerMap = useMemo(() => {
    const m = {};
    (app.answers || []).forEach((a) => { m[a.itemId] = a.value; });
    return m;
  }, [app.answers]);
  const score = app.score || { answered: 0, total: items.length, subscales: [] };
  const item = finished ? null : items[idx];

  const choose = async (value) => {
    if (saving || !item) return;
    setSaving(true);
    setSaveError(null);
    setNotice("");
    try {
      const updated = await saveScaleAnswers(app.id, [{ itemId: item.id, value }]);
      if (!mounted.current) return;
      setApp(updated);
      setIdx((i) => i + 1);
    } catch (err) {
      if (mounted.current) {
        setSaveError({ value, message: messageFor(err, { default: "Não foi possível salvar a resposta." }) });
      }
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  const back = () => {
    setSaveError(null);
    setNotice("");
    if (idx === 0) navigate("/avaliacoes");
    else setIdx(idx - 1);
  };

  const makeInsight = async () => {
    setInsight({ loading: true, failed: false });
    try {
      const updated = await generateScaleInsight(app.id);
      if (!mounted.current) return;
      setApp(updated);
      setInsight({ loading: false, failed: false });
    } catch (err) {
      if (mounted.current) setInsight({ loading: false, failed: true });
    }
  };

  const complete = async () => {
    setCompleting(true);
    setNotice("");
    try {
      const done = await completeScaleApplication(app.id);
      navigate(`/avaliacoes/resultado/${encodeURIComponent(done.id || app.id)}`, { replace: true });
    } catch (err) {
      const missing = missingItemIdsFromError(err);
      if (missing && missing.length) {
        const first = items.findIndex((it) => missing.includes(it.id));
        if (first >= 0) setIdx(first);
      }
      if (mounted.current) {
        setNotice(messageFor(err, { default: "Não foi possível concluir a escala." }));
        setCompleting(false);
      }
    }
  };

  const discard = async () => {
    const ok = await confirm({
      title: "Descartar rascunho?",
      message: "As respostas salvas serão apagadas e não podem ser recuperadas.",
      confirmLabel: "Descartar",
      cancelLabel: "Voltar",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteScaleApplication(app.id);
      toast.success("Rascunho descartado");
      navigate("/avaliacoes", { replace: true });
    } catch (err) {
      setNotice(messageFor(err, { default: "Não foi possível descartar o rascunho." }));
    }
  };

  const pct = score.total ? Math.round((score.answered / score.total) * 100) : 0;
  const allAnswered = score.total > 0 && score.answered >= score.total;
  const existingInsight = app.insight && app.insight.text;

  return (
    <div className="ds-page asm-page">
      <Navbar activePage="resources" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">{template.name}</h1>
            <p className="ds-page-header__subtitle">{app.studentName}</p>
          </div>
        </header>

        <div className="asm-flow">
          <div className="asm-progress">
            <div className="asm-progress__label">
              <span>{finished ? `${items.length} de ${items.length}` : `${idx + 1} de ${items.length}`}</span>
            </div>
            <div
              className="asm-progress__track"
              role="progressbar"
              aria-label={`${score.answered} de ${score.total} respostas salvas`}
              aria-valuemin={0}
              aria-valuemax={score.total}
              aria-valuenow={score.answered}
            >
              <div className="asm-progress__fill" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {!finished && (
            <>
              {template.instructions && <p className="asm-instructions">{template.instructions}</p>}
              <section className="ds-card asm-question" aria-labelledby="asm-q">
                <h2 className="asm-question__text" id="asm-q">{item.text}</h2>
                <div className="asm-options" role="group" aria-labelledby="asm-q">
                  {template.options.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      className="asm-option"
                      aria-pressed={answerMap[item.id] === o.value}
                      disabled={saving}
                      onClick={() => choose(o.value)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                <p className="asm-status" role="status" aria-live="polite">{saving ? "Salvando..." : ""}</p>
                {saveError && (
                  <p className="asm-error" role="alert">
                    <span>{saveError.message}</span>
                    <button type="button" className="ds-btn ds-btn--secondary" onClick={() => choose(saveError.value)}>
                      Tentar novamente
                    </button>
                  </p>
                )}
                {notice && <p className="asm-error" role="alert">{notice}</p>}
              </section>
              <div className="ds-action-bar">
                <button type="button" className="ds-btn ds-btn--secondary" onClick={back} disabled={saving}>
                  Voltar
                </button>
                {answerMap[item.id] !== undefined && (
                  <button type="button" className="ds-btn ds-btn--primary" onClick={() => setIdx(idx + 1)} disabled={saving}>
                    Avançar
                  </button>
                )}
              </div>
            </>
          )}

          {finished && (
            <>
              <section className="ds-card asm-score" aria-label="Pontuação">
                <p className="asm-score__label">{score.partial ? "Pontuação parcial" : "Pontuação"}</p>
                <p className="asm-score__value">{formatNumber(score.value)} de {formatNumber(score.max)}</p>
                <p className="asm-score__sub">{score.answered}/{score.total} respondidas</p>
                <BandBadge band={score.band} partial={score.partial} />
                {score.subscales && score.subscales.length > 0 && (
                  <ul className="asm-subs">
                    {score.subscales.map((s) => (
                      <li key={s.code} className="asm-sub">
                        <span className="asm-sub__name">{s.name}</span>
                        <span className="asm-sub__right">
                          <span className="asm-sub__value">{formatNumber(s.value)} de {formatNumber(s.max)}</span>
                          <BandBadge band={s.band} partial={score.partial} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="asm-note">{app.disclaimer || DEFAULT_DISCLAIMER}</p>
              </section>

              <section className="ds-card asm-insight" aria-label="Insight">
                {existingInsight && (
                  <>
                    <p className="asm-insight__label">Insight preliminar</p>
                    <p className="asm-insight__text">{app.insight.text}</p>
                  </>
                )}
                {insight.loading && <LoadingState message="Gerando insight..." />}
                {insight.failed && !insight.loading && (
                  <p className="asm-error" role="alert">Não foi possível gerar o insight. Tente novamente.</p>
                )}
                <button
                  type="button"
                  className="ds-btn ds-btn--secondary"
                  onClick={makeInsight}
                  disabled={insight.loading || completing}
                >
                  {insight.failed ? "Tentar gerar o insight de novo" : existingInsight ? "Gerar insight de novo" : "Gerar insight"}
                </button>
              </section>

              {notice && <p className="asm-error" role="alert">{notice}</p>}

              <div className="asm-actions-top">
                <button type="button" className="ds-btn ds-btn--secondary" onClick={() => setIdx(items.length - 1)} disabled={completing}>
                  Revisar respostas
                </button>
                <button type="button" className="ds-btn ds-btn--danger-soft" onClick={discard} disabled={completing}>
                  Descartar rascunho
                </button>
              </div>

              <div className="ds-action-bar">
                <button
                  type="button"
                  className="ds-btn ds-btn--secondary"
                  onClick={() => { toast.success("Rascunho salvo"); navigate("/avaliacoes"); }}
                  disabled={completing}
                >
                  Salvar rascunho
                </button>
                <button type="button" className="ds-btn ds-btn--primary" onClick={complete} disabled={!allAnswered || completing}>
                  {completing ? "Concluindo..." : "Concluir escala"}
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default function ApplyScalePage() {
  const { templateId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const studentId = params.get("studentId") || "";
  const applicationId = params.get("applicationId") || "";
  const [state, setState] = useState({ status: "opening", application: null, template: null, error: "" });
  const [attempt, setAttempt] = useState(0);
  const openedRef = useRef(null);

  const needsPicker = !studentId && !applicationId;

  useEffect(() => {
    if (needsPicker) return undefined;
    // Already opened this application (URL just got its applicationId via replace): keep state.
    if (openedRef.current && openedRef.current === applicationId) return undefined;
    let alive = true;
    setState({ status: "opening", application: null, template: null, error: "" });
    (async () => {
      try {
        let application;
        if (applicationId) {
          application = await getScaleApplication(applicationId);
        } else {
          try {
            application = await createScaleApplication({ studentId, templateId });
          } catch (err) {
            const draftId = draftIdFromError(err);
            if (!draftId) throw err;
            application = await getScaleApplication(draftId);
            if (alive) toast.info("Retomando o rascunho desta escala.");
          }
        }
        if (!alive) return;
        if (application.status === "COMPLETED") {
          navigate(`/avaliacoes/resultado/${encodeURIComponent(application.id)}`, { replace: true });
          return;
        }
        const template = await getScaleTemplate(application.templateId);
        if (!alive) return;
        openedRef.current = application.id;
        setState({ status: "ready", application, template, error: "" });
        if (application.id !== applicationId) {
          navigate(
            `/avaliacoes/aplicar/${encodeURIComponent(templateId)}?studentId=${encodeURIComponent(
              application.studentId || studentId
            )}&applicationId=${encodeURIComponent(application.id)}`,
            { replace: true }
          );
        }
      } catch (err) {
        if (alive) {
          setState({ status: "error", application: null, template: null, error: messageFor(err, { default: "" }) });
        }
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsPicker, templateId, studentId, applicationId, attempt]);

  if (needsPicker) {
    return (
      <StudentPicker
        onStart={(id) =>
          navigate(`/avaliacoes/aplicar/${encodeURIComponent(templateId)}?studentId=${encodeURIComponent(id)}`)
        }
      />
    );
  }

  if (state.status === "ready") {
    return <ScaleFlow key={state.application.id} application={state.application} template={state.template} />;
  }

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
            <h1 className="ds-page-header__title">Aplicar escala</h1>
            <p className="ds-page-header__subtitle">Avaliações</p>
          </div>
        </header>
        {state.status === "opening" && <LoadingState message="Abrindo a escala..." />}
        {state.status === "error" && (
          <ErrorState
            message={["Não foi possível abrir a escala.", state.error].filter(Boolean).join(" ")}
            onRetry={() => {
              openedRef.current = null;
              setAttempt((n) => n + 1);
            }}
          />
        )}
      </main>
    </div>
  );
}
