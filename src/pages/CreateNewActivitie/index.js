import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { createMultipleChoiceTask, MAX_MEDIA_SIZE_BYTES, MEDIA_TOO_LARGE_MESSAGE } from "../../api/tasks";
import { messageFor } from "../../api/client";
import iconTrash from "../../assets/images/trash.png";
import ActivityForm from "../../features/activities/editor/ActivityForm";
import { MC_ERROR_FALLBACKS } from "../../features/activities/editor/MultipleChoiceEditForm";
import {
  ACTIVITY_TYPES,
  ACTIVITY_TYPE_DESCRIPTIONS,
  ACTIVITY_TYPE_LABELS,
  isActivityType,
} from "../../features/activities/editor/schema";

const CATEGORIES = [
  { label: "Leitura", value: "reading", icon: "📖", color: "#D8F5F3" },
  { label: "Escrita", value: "writing", icon: "✏️", color: "#FDE3EE" },
  { label: "Vocabulário", value: "vocabulary", icon: "💬", color: "#FDF3D4" },
  { label: "Compreensão", value: "comprehension", icon: "🧠", color: "#E9E1FB" },
];

const MC_TYPE = "multipleChoice";

let localIdCounter = 0;
function newLocalId() {
  return `local_${++localIdCounter}`;
}

function newAlternative(text = "", isCorrect = false) {
  return { _localId: newLocalId(), text, isCorrect };
}

function newTask() {
  return {
    _localId: newLocalId(),
    prompt: "",
    alternatives: [newAlternative("", true), newAlternative()],
    imageFile: null, // local File — sent in the multipart of /task/create
    audioFile: null,
  };
}

/** Existing multiple-choice builder (one or several activities, saved together). */
function MultipleChoiceCreateForm({ onDirtyChange, onCancel, onSaved }) {
  const toast = useToast();

  const [selectedCategory, setSelectedCategory] = useState("reading");
  const [tasks, setTasks] = useState([newTask()]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const errorRef = useRef(null);

  // Makes sure the error banner shows when the user saves far below it
  useEffect(() => {
    if (errorMsg && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [errorMsg]);

  useEffect(() => {
    const dirty = tasks.some(
      (t) =>
        t.prompt.trim() ||
        t.imageFile ||
        t.audioFile ||
        t.alternatives.some((alt) => alt.text.trim()),
    );
    onDirtyChange(Boolean(dirty));
  }, [tasks, onDirtyChange]);

  // ── Activity / alternative mutations ───────────────────────────────────────

  const addTask = () => {
    setTasks((prev) => [...prev, newTask()]);
  };

  const removeTask = (localId) => {
    setTasks((prev) => prev.filter((t) => t._localId !== localId));
  };

  const updateTask = (localId, field, value) => {
    setTasks((prev) =>
      prev.map((t) => (t._localId === localId ? { ...t, [field]: value } : t)),
    );
  };

  const addTaskAlternative = (taskLocalId) => {
    setTasks((prev) =>
      prev.map((t) =>
        t._localId === taskLocalId
          ? { ...t, alternatives: [...t.alternatives, newAlternative()] }
          : t,
      ),
    );
  };

  const updateAlternativeText = (taskLocalId, altLocalId, text) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t._localId !== taskLocalId) return t;
        return {
          ...t,
          alternatives: t.alternatives.map((alt) =>
            alt._localId === altLocalId ? { ...alt, text } : alt,
          ),
        };
      }),
    );
  };

  const markCorrectAlternative = (taskLocalId, altLocalId) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t._localId !== taskLocalId) return t;
        return {
          ...t,
          alternatives: t.alternatives.map((alt) => ({
            ...alt,
            isCorrect: alt._localId === altLocalId,
          })),
        };
      }),
    );
  };

  const removeAlternative = (taskLocalId, altLocalId) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t._localId !== taskLocalId) return t;
        return {
          ...t,
          alternatives: t.alternatives.filter((alt) => alt._localId !== altLocalId),
        };
      }),
    );
  };

  const attachMedia = (taskLocalId, kind, file) => {
    if (!file) return;
    setErrorMsg("");
    if (file.size > MAX_MEDIA_SIZE_BYTES) {
      setErrorMsg(MEDIA_TOO_LARGE_MESSAGE);
      return;
    }
    updateTask(taskLocalId, kind === "image" ? "imageFile" : "audioFile", file);
  };

  const removeMedia = (taskLocalId, kind) => {
    updateTask(taskLocalId, kind === "image" ? "imageFile" : "audioFile", null);
  };

  // ── Validation & saving (one POST /task/create per activity) ───────────────

  const validate = () => {
    if (tasks.length === 0) {
      setErrorMsg("Adicione pelo menos uma atividade.");
      return false;
    }
    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      const num = i + 1;
      if (!t.prompt.trim()) {
        setErrorMsg(`A atividade ${num} está sem enunciado.`);
        return false;
      }
      const filledAlts = t.alternatives.filter((alt) => alt.text.trim());
      if (filledAlts.length < 2) {
        setErrorMsg(`A atividade ${num} precisa de pelo menos 2 alternativas preenchidas.`);
        return false;
      }
      if (filledAlts.filter((alt) => alt.isCorrect).length !== 1) {
        setErrorMsg(`A atividade ${num} precisa de exatamente 1 alternativa correta.`);
        return false;
      }
    }
    return true;
  };

  const handleSave = async () => {
    if (saving) return;
    setErrorMsg("");
    if (!validate()) return;

    setSaving(true);
    const failed = [];
    let lastError = null;
    for (const task of tasks) {
      try {
        await createMultipleChoiceTask({
          category: selectedCategory,
          prompt: task.prompt.trim(),
          alternatives: task.alternatives
            .filter((alt) => alt.text.trim())
            .map((alt) => ({ text: alt.text.trim(), isCorrect: alt.isCorrect })),
          imageFile: task.imageFile || undefined,
          audioFile: task.audioFile || undefined,
        });
      } catch (error) {
        lastError = error;
        failed.push(task);
      }
    }
    setSaving(false);

    if (failed.length === 0) {
      toast.success(tasks.length > 1 ? "Atividades criadas." : "Atividade criada.");
      onSaved();
      return;
    }

    // Keep only the ones that failed on screen, so they can be sent again
    const savedCount = tasks.length - failed.length;
    setTasks(failed);
    const reason = messageFor(lastError, MC_ERROR_FALLBACKS);
    setErrorMsg(
      savedCount > 0
        ? `${savedCount} atividade(s) criada(s), mas ${failed.length} falhou(aram). As que falharam continuam abaixo — tente salvar novamente. ${reason}`
        : reason,
    );
  };

  return (
    <>
      {errorMsg && (
        <div className="ta-form-error" role="alert" ref={errorRef}>
          {errorMsg}
        </div>
      )}

      {/* Categories */}
      <div className="ta-categories" role="group" aria-label="Categoria">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            className={`ta-category-tile ${selectedCategory === cat.value ? "selected" : ""}`}
            style={{ backgroundColor: cat.color }}
            onClick={() => setSelectedCategory(cat.value)}
            aria-pressed={selectedCategory === cat.value}
            type="button"
          >
            <span className="ta-category-icon" aria-hidden="true">{cat.icon}</span>
            <span className="ta-category-label">{cat.label}</span>
          </button>
        ))}
      </div>

      {/* Activities */}
      <section className="ds-card ta-section">
        <div className="ta-tasks-header">
          <h2 className="ta-section-title">Atividades ({tasks.length})</h2>
          <div className="ta-tasks-actions">
            <button type="button" className="ds-btn ds-btn--mint" onClick={addTask}>
              + Adicionar Atividade
            </button>
          </div>
        </div>

        {tasks.length === 0 ? (
          <div className="ds-empty ta-tasks-empty">
            <p className="ds-empty__title">Nenhuma atividade adicionada</p>
            <span className="ds-empty__text">Clique em "Adicionar Atividade" para começar</span>
          </div>
        ) : (
          <>
            <div className="ta-tasks-list">
              {tasks.map((task, index) => (
                <div key={task._localId} className="ta-task-card">
                  <div className="ta-task-top">
                    <span className="ta-task-label">Atividade {index + 1}</span>
                    <button
                      type="button"
                      className="ta-remove-task-btn"
                      onClick={() => removeTask(task._localId)}
                      title="Remover atividade"
                      aria-label="Remover atividade"
                    >
                      <img src={iconTrash} alt="" />
                    </button>
                  </div>

                  <input
                    type="text"
                    className="ds-input ta-form-input"
                    placeholder="Digite o enunciado da atividade..."
                    aria-label={`Enunciado da atividade ${index + 1}`}
                    value={task.prompt}
                    onChange={(e) => updateTask(task._localId, "prompt", e.target.value)}
                  />

                  <div className="ta-alternatives-section">
                    <span className="ta-label">Alternativas (marque a correta) *</span>
                    <div className="ta-alternatives-list">
                      {task.alternatives.map((alt, altIdx) => (
                        <div key={alt._localId} className="ta-alternative-row">
                          <label className="ta-radio-cell">
                            <input
                              type="radio"
                              name={`correct-${task._localId}`}
                              checked={alt.isCorrect}
                              onChange={() =>
                                markCorrectAlternative(task._localId, alt._localId)
                              }
                              title="Alternativa correta"
                              aria-label={`Alternativa ${altIdx + 1} correta`}
                            />
                          </label>
                          <input
                            type="text"
                            className="ds-input ta-form-input ta-alternative-input"
                            placeholder={`Alternativa ${altIdx + 1}`}
                            aria-label={`Texto da alternativa ${altIdx + 1}`}
                            value={alt.text}
                            onChange={(e) =>
                              updateAlternativeText(
                                task._localId,
                                alt._localId,
                                e.target.value,
                              )
                            }
                          />
                          <button
                            type="button"
                            className="ta-remove-alt-btn"
                            onClick={() => removeAlternative(task._localId, alt._localId)}
                            title="Remover alternativa"
                            aria-label="Remover alternativa"
                          >
                            <img src={iconTrash} alt="" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="ds-btn ds-btn--ghost ds-btn--sm ta-add-alt-btn"
                      onClick={() => addTaskAlternative(task._localId)}
                    >
                      + Adicionar Alternativa
                    </button>
                  </div>

                  <div className="ta-media-section">
                    <span className="ta-label">Mídia (opcional)</span>
                    <div className="ta-media-controls">
                      {task.imageFile ? (
                        <span className="ta-media-badge">
                          <span className="ta-media-name">🖼️ {task.imageFile.name}</span>
                          <button
                            type="button"
                            onClick={() => removeMedia(task._localId, "image")}
                            title="Remover imagem"
                            aria-label="Remover imagem"
                          >
                            ×
                          </button>
                        </span>
                      ) : (
                        <label className="ta-media-upload-btn">
                          + Imagem
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={(e) => {
                              attachMedia(task._localId, "image", e.target.files[0]);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                      {task.audioFile ? (
                        <span className="ta-media-badge">
                          <span className="ta-media-name">🎵 {task.audioFile.name}</span>
                          <button
                            type="button"
                            onClick={() => removeMedia(task._localId, "audio")}
                            title="Remover áudio"
                            aria-label="Remover áudio"
                          >
                            ×
                          </button>
                        </span>
                      ) : (
                        <label className="ta-media-upload-btn">
                          + Áudio
                          <input
                            type="file"
                            accept="audio/*"
                            hidden
                            onChange={(e) => {
                              attachMedia(task._localId, "audio", e.target.files[0]);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button type="button" className="ta-add-more-btn" onClick={addTask}>
              + Adicionar Atividade
            </button>
          </>
        )}
      </section>

      <div className="ds-action-bar ta-action-bar">
        <button type="button" className="ds-btn ds-btn--secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </button>
        <button
          type="button"
          className="ds-btn ds-btn--primary ds-btn--lg"
          onClick={handleSave}
          disabled={saving}
          aria-busy={saving}
        >
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </>
  );
}

function TypeChooser({ onChoose }) {
  const options = [
    { type: MC_TYPE, label: "Múltipla escolha", description: "Leia e responda, com imagem ou áudio opcionais" },
    ...ACTIVITY_TYPES.map((type) => ({
      type,
      label: ACTIVITY_TYPE_LABELS[type],
      description: ACTIVITY_TYPE_DESCRIPTIONS[type],
    })),
  ];
  return (
    <section className="aed-chooser" aria-labelledby="aed-chooser-title">
      <h2 id="aed-chooser-title" className="aed-chooser__title">
        Que tipo de atividade?
      </h2>
      <div className="aed-chooser__list">
        {options.map((option) => (
          <button key={option.type} type="button" className="aed-option" onClick={() => onChoose(option.type)}>
            <span className="aed-option__name">{option.label}</span>
            <span className="aed-option__desc">{option.description}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function CreateActivitiesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const requested = params.get("tipo");
  const selected = requested === MC_TYPE || isActivityType(requested) ? requested : null;
  const dirtyRef = useRef(false);

  const onDirtyChange = useCallback((dirty) => {
    dirtyRef.current = dirty;
  }, []);

  const confirmDiscard = async () => {
    if (!dirtyRef.current) return true;
    return confirm({
      title: "Descartar o que foi preenchido?",
      message: "O que você já preencheu nesta atividade será perdido.",
      confirmLabel: "Descartar",
      cancelLabel: "Continuar editando",
      tone: "danger",
    });
  };

  const choose = (type) => {
    dirtyRef.current = false;
    setParams({ tipo: type });
  };

  const backToChooser = async () => {
    if (!(await confirmDiscard())) return;
    dirtyRef.current = false;
    setParams({}, { replace: true });
  };

  const leave = async () => {
    if (!(await confirmDiscard())) return;
    navigate("/activitiesMain");
  };

  const onBack = selected ? backToChooser : () => navigate("/activitiesMain");

  const onSaved = (created) => {
    dirtyRef.current = false;
    if (created && created.id) {
      navigate("/activityDetails", { state: { activityId: created.id }, replace: true });
    } else {
      navigate("/activitiesMain", { replace: true });
    }
  };

  // Typed ?tipo= that is not a known type falls back to the chooser (with a hint).
  useEffect(() => {
    if (requested && !selected) {
      toast.info("Escolha o tipo de atividade.");
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested, selected]);

  const subtitle = !selected
    ? "Banco de atividades"
    : selected === MC_TYPE
      ? "Monte uma ou várias atividades e salve tudo de uma vez"
      : ACTIVITY_TYPE_LABELS[selected];

  return (
    <div className="ds-page ta-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow ta-content">
        <header className="ds-page-header ta-header">
          <div className="ds-page-header__text ta-header-text">
            <button type="button" className="ds-back-btn" aria-label="Voltar" onClick={onBack}>
              <BackArrowIcon />
            </button>
            <div className="ta-header-copy">
              <h1 className="ds-page-header__title">Nova atividade</h1>
              <p className="ds-page-header__subtitle">{subtitle}</p>
            </div>
          </div>
        </header>

        {!selected ? <TypeChooser onChoose={choose} /> : null}

        {selected ? (
          <div className="aed-type-bar">
            <span className="ds-badge">
              {selected === MC_TYPE ? "Múltipla escolha" : ACTIVITY_TYPE_LABELS[selected]}
            </span>
            <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={backToChooser}>
              Trocar tipo
            </button>
          </div>
        ) : null}

        {selected === MC_TYPE ? (
          <MultipleChoiceCreateForm onDirtyChange={onDirtyChange} onCancel={leave} onSaved={() => onSaved(null)} />
        ) : null}

        {selected && selected !== MC_TYPE ? (
          <ActivityForm
            key={selected}
            type={selected}
            onDirtyChange={onDirtyChange}
            onCancel={leave}
            onSaved={onSaved}
          />
        ) : null}
      </main>
    </div>
  );
}

export default CreateActivitiesPage;
