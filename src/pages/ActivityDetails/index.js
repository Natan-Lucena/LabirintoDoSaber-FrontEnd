import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./style.css";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import Navbar from "../../components/ui/NavBar/index.js";
import { LoadingState, ErrorState, EmptyState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { getTask, duplicateTask, deleteTask } from "../../api/tasks";
import { getApiError, messageFor } from "../../api/client";
import { useSession } from "../../auth/SessionProvider";
import useTaskSkills from "../../features/activities/useTaskSkills";
import { taskDisplayTitle } from "../../features/activities/taskTitle";
import { taskIcon } from "../../features/activities/catalog/icons";
import {
  CATEGORY_LABELS,
  TASK_TYPE_LABELS,
  FORMAT_LABELS,
  taskFormat,
  isLibraryTask,
  isPlayableTask,
  isPrintableTask,
  isMultipleChoiceType,
  canEditTask,
  taskIconKind,
  toneStyle,
  colorName,
} from "../../features/activities/taskUtils";

const LAYOUT_LABELS = { LIST: "Lista", GRID: "Grade", SEQUENCE: "Sequência" };

function mediaUrl(value) {
  if (!value) return null;
  if (typeof value === "string" && value.startsWith("http")) return value;
  const base = process.env.REACT_APP_API_BASE_URL || "";
  return base ? `${base.replace(/\/$/, "")}${value.startsWith("/") ? value : `/${value}`}` : value;
}

function AudioPlayer({ src }) {
  if (!src) return null;
  return (
    <div className="actd-audio-wrap">
      <audio src={src} controls className="actd-audio" />
    </div>
  );
}

function ContentSummary({ task }) {
  const c = task.content;
  if (!c || typeof c !== "object") return null;

  if (task.type === "wordBuilder" && c.kind === "wordBuilder") {
    const extras = Array.isArray(c.distractors) ? c.distractors : [];
    return (
      <section className="ds-card">
        <h3 className="actd-section-title">Palavra</h3>
        <p className="actd-word">{c.word}</p>
        <p className="actd-kv">
          <span className="actd-kv__label">Letras extras:</span> {extras.length > 0 ? extras.join(", ") : "nenhuma"}
        </p>
        {c.hintImageUrl ? (
          <div className="actd-media-wrap">
            <img src={mediaUrl(c.hintImageUrl)} alt="Dica da palavra" className="actd-image" />
          </div>
        ) : null}
        {c.hintAudioUrl ? <AudioPlayer src={mediaUrl(c.hintAudioUrl)} /> : null}
      </section>
    );
  }

  if (task.type === "colorMatch" && c.kind === "colorMatch" && Array.isArray(c.pairs)) {
    return (
      <section className="ds-card">
        <h3 className="actd-section-title">Pares de cores</h3>
        <ul className="actd-list">
          {c.pairs.map((p) => (
            <li className="actd-pair" key={p.id || p.word}>
              <span className="actd-swatch" style={{ background: p.colorHex }} aria-hidden="true" />
              <span className="actd-pair__word">{p.word}</span>
              <span className="actd-pair__name">{colorName(p.colorHex)}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (task.type === "memoryGame" && c.kind === "memoryGame" && Array.isArray(c.cards)) {
    return (
      <section className="ds-card">
        <h3 className="actd-section-title">Cartas ({c.cards.length})</h3>
        <ul className="actd-list actd-cards">
          {c.cards.map((card, i) => (
            <li className="actd-card-item" key={card.id || i}>
              {card.imageUrl ? <img src={mediaUrl(card.imageUrl)} alt="" className="actd-card-thumb" /> : null}
              <span>{card.label || "Carta com imagem"}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (task.type === "printable" && c.kind === "printable") {
    const items = Array.isArray(c.items) ? c.items : [];
    return (
      <section className="ds-card">
        <h3 className="actd-section-title">Folha para imprimir</h3>
        <p className="actd-word actd-word--sm">{c.title}</p>
        <p className="actd-enunciado">{c.instructions}</p>
        <p className="actd-kv">
          <span className="actd-kv__label">Disposição:</span> {LAYOUT_LABELS[c.layout] || c.layout}
        </p>
        <p className="actd-kv">
          <span className="actd-kv__label">Itens:</span> {items.length}
        </p>
      </section>
    );
  }
  return null;
}

function ActivityDetailsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const confirm = useConfirm();
  const { userId } = useSession();
  const { labelFor } = useTaskSkills();
  const activityId = location.state && location.state.activityId;

  const [state, setState] = useState({ status: "loading", task: null });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    let cancelled = false;
    setState({ status: "loading", task: null });
    getTask(activityId)
      .then((task) => {
        if (!cancelled) setState({ status: "ready", task });
      })
      .catch((err) => {
        if (cancelled) return;
        const { status, code } = getApiError(err);
        setState({ status: status === 404 || code === "TASK_NOT_FOUND" ? "notfound" : "error", task: null });
      });
    return () => {
      cancelled = true;
    };
  }, [activityId]);

  useEffect(() => {
    if (!activityId) {
      navigate("/activitiesMain", { replace: true });
      return undefined;
    }
    return load();
  }, [activityId, navigate, load]);

  const goBack = () => {
    if (location.key && location.key !== "default") navigate(-1);
    else navigate("/activitiesMain");
  };

  if (!activityId) return null;

  const { status, task } = state;

  const handleDuplicate = async () => {
    setBusy(true);
    try {
      const copy = await duplicateTask(task.id);
      toast.success("Cópia criada. Agora você pode editá-la.");
      navigate("/activityDetails", { state: { activityId: copy.id }, replace: false });
    } catch (err) {
      toast.error(
        messageFor(err, {
          UNAUTHORIZED: "Você não tem acesso a esta atividade.",
          TASK_NOT_FOUND: "Atividade não encontrada.",
          403: "Você não tem acesso a esta atividade.",
          404: "Atividade não encontrada.",
          default: "Não foi possível duplicar. Tente novamente.",
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Excluir Atividade?",
      message: "Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteTask(task.id);
      toast.success("Atividade excluída.");
      navigate("/activitiesMain");
    } catch (err) {
      toast.error(
        messageFor(err, {
          TASK_NOT_FOUND: "Atividade não encontrada.",
          404: "Atividade não encontrada.",
          default: "Não foi possível excluir. Tente novamente.",
        }),
      );
      setBusy(false);
    }
  };

  let body = null;
  if (status === "loading") {
    body = <LoadingState message="Carregando atividade" />;
  } else if (status === "notfound") {
    body = (
      <EmptyState
        title="Atividade não encontrada."
        actions={
          <button type="button" className="ds-btn ds-btn--primary" onClick={() => navigate("/activitiesMain")}>
            Voltar
          </button>
        }
      />
    );
  } else if (status === "error") {
    body = <ErrorState message="Não foi possível carregar a atividade." onRetry={load} />;
  } else if (task) {
    const library = isLibraryTask(task);
    const printable = isPrintableTask(task);
    const playable = isPlayableTask(task);
    const editable = canEditTask(task, userId);
    const tone = toneStyle(task.tone);
    const skills = Array.isArray(task.skills) ? task.skills : [];
    const alternatives = Array.isArray(task.alternatives) ? task.alternatives : [];
    const title = taskDisplayTitle(task);
    const showPrompt = task.prompt && task.prompt !== title;

    body = (
      <div className="actd-stack">
        <section className="ds-card actd-summary">
          <span className="actd-summary-icon" style={{ background: tone.background, color: tone.icon }}>
            {taskIcon(taskIconKind(task), { size: 26 })}
          </span>
          <div className="actd-summary-info">
            <h2 className="actd-prompt">{title}</h2>
            <div className="actd-badges">
              <span className="ds-badge actd-category">{CATEGORY_LABELS[task.category] || task.category}</span>
              <span className="ds-badge ds-badge--neutral">{TASK_TYPE_LABELS[task.type] || task.type}</span>
              {TASK_TYPE_LABELS[task.type] !== FORMAT_LABELS[taskFormat(task)] ? (
                <span className="ds-badge ds-badge--neutral">{FORMAT_LABELS[taskFormat(task)]}</span>
              ) : null}
              {library ? <span className="ds-badge">Pronta</span> : null}
            </div>
            {skills.length > 0 || task.theme ? (
              <ul className="actd-tags" aria-label="Habilidades e tema">
                {skills.map((code) => (
                  <li className="actd-tag" key={code}>
                    {labelFor(code)}
                  </li>
                ))}
                {task.theme ? <li className="actd-tag actd-tag--theme">Tema: {task.theme}</li> : null}
              </ul>
            ) : null}
          </div>
        </section>

        {showPrompt || (!printable && isMultipleChoiceType(task.type)) ? (
          <section className="ds-card">
            <h3 className="actd-section-title">Enunciado</h3>
            <p className="actd-enunciado">{task.prompt || "—"}</p>
          </section>
        ) : null}

        {isMultipleChoiceType(task.type) && alternatives.length > 0 ? (
          <section className="ds-card">
            <h3 className="actd-section-title">Alternativas</h3>
            <ul className="actd-alternativas">
              {alternatives.map((opt, idx) => (
                <li key={opt.id || idx} className={`actd-alt-item ${opt.isCorrect ? "actd-alt-correct" : ""}`}>
                  <span className="actd-alt-text">{opt.text || "—"}</span>
                  {opt.isCorrect ? <span className="ds-badge actd-alt-badge">Correta</span> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {task.type === "multipleChoiceWithMedia" && task.imageFile ? (
          <section className="ds-card">
            <h3 className="actd-section-title">Imagem</h3>
            <div className="actd-media-wrap">
              <img src={mediaUrl(task.imageFile)} alt="Imagem da atividade" className="actd-image" />
            </div>
          </section>
        ) : null}

        {task.type === "multipleChoiceWithMedia" && task.audioFile ? (
          <section className="ds-card">
            <h3 className="actd-section-title">Áudio</h3>
            <AudioPlayer src={mediaUrl(task.audioFile)} />
          </section>
        ) : null}

        <ContentSummary task={task} />

        <div className="ds-action-bar actd-actions">
          {printable ? (
            <button
              type="button"
              className="ds-btn ds-btn--primary"
              onClick={() => navigate(`/atividades/${encodeURIComponent(task.id)}/imprimir`)}
            >
              Imprimir
            </button>
          ) : playable ? (
            <button
              type="button"
              className="ds-btn ds-btn--primary"
              onClick={() => navigate(`/atividades/${encodeURIComponent(task.id)}/jogar`)}
            >
              Jogar
            </button>
          ) : null}
          {library ? (
            <button type="button" className="ds-btn ds-btn--secondary" onClick={handleDuplicate} disabled={busy}>
              {busy ? "Duplicando..." : "Duplicar para editar"}
            </button>
          ) : null}
          {editable ? (
            <>
              <button
                type="button"
                className="ds-btn ds-btn--secondary"
                onClick={() => navigate(`/atividades/${encodeURIComponent(task.id)}/editar`)}
                disabled={busy}
              >
                Editar Atividade
              </button>
              <button type="button" className="ds-btn ds-btn--danger-soft" onClick={handleDelete} disabled={busy}>
                Excluir Atividade
              </button>
            </>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="ds-page actd-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow actd-container">
        <header className="ds-page-header actd-header">
          <div className="ds-page-header__text actd-topbar">
            <button type="button" onClick={goBack} className="ds-back-btn" aria-label="Voltar">
              <BackArrowIcon />
            </button>
            <div className="actd-titles">
              <h1 className="ds-page-header__title">Detalhes da Atividade</h1>
            </div>
          </div>
        </header>
        {body}
      </main>
    </div>
  );
}

export default ActivityDetailsPage;
