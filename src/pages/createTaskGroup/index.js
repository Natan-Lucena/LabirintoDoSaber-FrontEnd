import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import AiAssistantModal from "./AiAssistantModal.js";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import iconTrash from "../../assets/images/trash.png";
import GroupForm from "../../features/activities/content/GroupForm";
import { useToast } from "../../components/ui/Toast";
import { messageFor } from "../../api/client";
import { createTasksBatch, uploadTaskMedia } from "../../api/tasks";

const CATEGORIES = [
  { label: "Leitura", value: "reading", icon: "📖", color: "#D8F5F3" },
  { label: "Escrita", value: "writing", icon: "✏️", color: "#FDE3EE" },
  { label: "Vocabulário", value: "vocabulary", icon: "💬", color: "#FDF3D4" },
  { label: "Compreensão", value: "comprehension", icon: "🧠", color: "#E9E1FB" },
];

let localIdCounter = 0;
function newLocalId() {
  return `local_${++localIdCounter}`;
}

function newAlternative(text = "", isCorrect = false) {
  return { _localId: newLocalId(), text, isCorrect };
}

function newManualTask() {
  return {
    _localId: newLocalId(),
    source: "manual",
    included: true,
    prompt: "",
    alternatives: [newAlternative("", true), newAlternative()],
    imageFile: null,
    audioFile: null,
    uploadingMedia: null,
  };
}

const SparkleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M12 3L13.8 8.2L19 10L13.8 11.8L12 17L10.2 11.8L5 10L10.2 8.2L12 3Z"
      fill="currentColor"
    />
    <path d="M19 15L19.9 17.1L22 18L19.9 18.9L19 21L18.1 18.9L16 18L18.1 17.1L19 15Z" fill="currentColor" />
  </svg>
);

function CreateTaskGroupPage() {
  const navigate = useNavigate();
  const toast = useToast();

  // "new" = criar atividades novas (comportamento original); "existing" = usar atividades existentes.
  const [mode, setMode] = useState("new");
  const [name, setName] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("reading");
  const [tasks, setTasks] = useState([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const errorRef = useRef(null);

  // Garante que o aviso de erro fique visível quando o usuário salva no rodapé.
  useEffect(() => {
    if (errorMsg && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [errorMsg]);

  // ── Mutações de atividades / alternativas ──────────────────────────────────

  const addManualTask = () => {
    setTasks((prev) => [...prev, newManualTask()]);
  };

  const addGeneratedTasks = (generated) => {
    setTasks((prev) => [
      ...prev,
      ...generated.map((task) => ({
        _localId: newLocalId(),
        source: "ai",
        included: true,
        prompt: task.prompt || "",
        alternatives: (task.alternatives || []).map((alt) =>
          newAlternative(alt.text || "", Boolean(alt.isCorrect)),
        ),
        imageFile: null,
        audioFile: null,
        uploadingMedia: null,
      })),
    ]);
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

  // ── Upload de mídia (POST /task/upload-media) ──────────────────────────────

  const handleMediaUpload = async (taskLocalId, kind, file) => {
    if (!file) return;
    setErrorMsg("");

    updateTask(taskLocalId, "uploadingMedia", kind);
    try {
      const url = await uploadTaskMedia(file);
      const field = kind === "image" ? "imageFile" : "audioFile";
      updateTask(taskLocalId, field, url);
    } catch (error) {
      setErrorMsg(
        error && error.isFileTooLarge
          ? "O arquivo deve ter no máximo 10 MB."
          : messageFor(error, {
              "THIS FILE IS TO LARGE": "O arquivo deve ter no máximo 10 MB.",
              default: "Erro ao enviar o arquivo. Tente novamente.",
            }),
      );
    } finally {
      updateTask(taskLocalId, "uploadingMedia", null);
    }
  };

  const removeMedia = (taskLocalId, kind) => {
    updateTask(taskLocalId, kind === "image" ? "imageFile" : "audioFile", null);
  };

  // ── Validação & salvamento (POST /task/batch) ──────────────────────────────

  const includedTasks = tasks.filter((t) => t.included);

  const validate = () => {
    if (!name.trim()) {
      setErrorMsg("O nome do grupo de atividades é obrigatório.");
      return false;
    }
    if (includedTasks.length === 0) {
      setErrorMsg("Adicione (e mantenha selecionada) pelo menos uma atividade.");
      return false;
    }
    if (tasks.some((t) => t.uploadingMedia)) {
      setErrorMsg("Aguarde o envio da mídia terminar antes de salvar.");
      return false;
    }
    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      if (!t.included) continue;
      const num = i + 1;
      if (!t.prompt.trim()) {
        setErrorMsg(`A pergunta ${num} está sem enunciado.`);
        return false;
      }
      const filledAlts = t.alternatives.filter((alt) => alt.text.trim());
      if (filledAlts.length < 2) {
        setErrorMsg(`A pergunta ${num} precisa de pelo menos 2 alternativas preenchidas.`);
        return false;
      }
      if (filledAlts.filter((alt) => alt.isCorrect).length !== 1) {
        setErrorMsg(`A pergunta ${num} precisa de exatamente 1 alternativa correta.`);
        return false;
      }
    }
    return true;
  };

  const buildPayload = () => ({
    name: name.trim(),
    category: selectedCategory,
    tasks: includedTasks.map((t) => {
      const hasMedia = Boolean(t.imageFile || t.audioFile);
      const task = {
        category: selectedCategory,
        type: hasMedia ? "multipleChoiceWithMedia" : "multipleChoice",
        prompt: t.prompt.trim(),
        alternatives: t.alternatives
          .filter((alt) => alt.text.trim())
          .map((alt) => ({ text: alt.text.trim(), isCorrect: alt.isCorrect })),
      };
      if (t.imageFile) task.imageFile = t.imageFile;
      if (t.audioFile) task.audioFile = t.audioFile;
      return task;
    }),
  });

  const handleSave = async () => {
    setErrorMsg("");
    if (!validate()) return;

    setSaving(true);
    try {
      await createTasksBatch(buildPayload());
      toast.success("Grupo criado.");
      navigate("/activitiesMain");
    } catch (error) {
      setErrorMsg(
        messageFor(error, {
          INVALID_TASK_DATA:
            "Alguma atividade está inválida (alternativas, resposta correta ou mídia). Revise e tente novamente.",
          EMPTY_TASK_LIST: "Adicione pelo menos uma atividade.",
          default: "Erro ao salvar o grupo de atividades. Tente novamente.",
        }),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ds-page tg-page">
      <Navbar activePage="activities" />

      <main className="ds-container ds-container--narrow tg-content">
        <header className="ds-page-header tg-header">
          <div className="ds-page-header__text tg-header-text">
            <button
              type="button"
              className="ds-back-btn"
              aria-label="Voltar"
              onClick={() => navigate("/activitiesMain")}
            >
              <BackArrowIcon />
            </button>
            <div className="tg-header-copy">
              <h1 className="ds-page-header__title">Criar Grupo de Atividades</h1>
            </div>
          </div>
        </header>

        <div
          className="ds-segmented ds-segmented--block tg-mode-switch"
          role="tablist"
          aria-label="Como montar o grupo"
        >
          <button
            type="button"
            role="tab"
            id="tg-mode-existing"
            aria-selected={mode === "existing"}
            className={`ds-segmented__item${mode === "existing" ? " is-active" : ""}`}
            onClick={() => setMode("existing")}
          >
            Usar atividades existentes
          </button>
          <button
            type="button"
            role="tab"
            id="tg-mode-new"
            aria-selected={mode === "new"}
            className={`ds-segmented__item${mode === "new" ? " is-active" : ""}`}
            onClick={() => setMode("new")}
          >
            Criar novas atividades
          </button>
        </div>

        {mode === "existing" ? (
          <GroupForm
            variant="page"
            idPrefix="tg-existing"
            onCancel={() => navigate("/activitiesMain")}
            onSaved={(created) =>
              created && created.id
                ? navigate("/GroupDetails", { state: { groupId: created.id } })
                : navigate("/activitiesMain")
            }
          />
        ) : (
          <>
          {errorMsg && (
            <div className="tg-form-error" role="alert" ref={errorRef}>
              {errorMsg}
            </div>
          )}

          {/* Informações do grupo */}
          <section className="ds-card tg-section">
            <h2 className="tg-section-title">Informações do Grupo</h2>
            <div className="tg-field">
              <label className="ds-label tg-label" htmlFor="tg-group-name">
                Nome do grupo de atividades *
              </label>
              <input
                id="tg-group-name"
                type="text"
                className="ds-input tg-form-input"
                placeholder="Ex: Fonemas Funcionais"
                value={name}
                maxLength={200}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </section>

          {/* Categorias */}
          <div className="tg-categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                className={`tg-category-tile ${selectedCategory === cat.value ? "selected" : ""}`}
                style={{ backgroundColor: cat.color }}
                onClick={() => setSelectedCategory(cat.value)}
                aria-pressed={selectedCategory === cat.value}
                type="button"
              >
                <span className="tg-category-icon" aria-hidden="true">
                  {cat.icon}
                </span>
                <span className="tg-category-label">{cat.label}</span>
              </button>
            ))}
          </div>

          {/* Perguntas */}
          <section className="ds-card tg-section">
            <div className="tg-questions-header">
              <h2 className="tg-section-title">Perguntas ({includedTasks.length})</h2>
              <div className="tg-questions-actions">
                <button
                  type="button"
                  className="ds-btn ds-btn--secondary tg-ai-btn"
                  onClick={() => setIsAiModalOpen(true)}
                >
                  <SparkleIcon />
                  Gerar com IA
                </button>
                <button
                  type="button"
                  className="ds-btn ds-btn--mint tg-add-task-btn"
                  onClick={addManualTask}
                >
                  + Adicionar Atividade
                </button>
              </div>
            </div>

            {tasks.length === 0 ? (
              <div className="ds-empty tg-questions-empty">
                <div className="ds-empty__icon" aria-hidden="true">
                  <SparkleIcon />
                </div>
                <p className="ds-empty__title">Nenhuma pergunta adicionada</p>
                <span className="ds-empty__text">
                  Clique em "Adicionar Atividade" ou gere com IA para começar
                </span>
              </div>
            ) : (
              <div className="tg-questions-list">
                {tasks.map((task, index) => (
                  <div
                    key={task._localId}
                    className={`tg-question-card ${!task.included ? "tg-question-card--excluded" : ""}`}
                  >
                    <div className="tg-question-top">
                      <span className="tg-question-label">Pergunta {index + 1}</span>
                      {task.source === "ai" && (
                        <span className="ds-badge tg-ai-badge">✦ Gerada por IA</span>
                      )}
                      <div className="tg-question-top-actions">
                        {task.source === "ai" && (
                          <label className="tg-include-label">
                            <input
                              type="checkbox"
                              checked={task.included}
                              onChange={(e) =>
                                updateTask(task._localId, "included", e.target.checked)
                              }
                            />
                            Incluir no grupo
                          </label>
                        )}
                        <button
                          type="button"
                          className="tg-remove-task-btn"
                          onClick={() => removeTask(task._localId)}
                          title="Remover pergunta"
                          aria-label="Remover pergunta"
                        >
                          <img src={iconTrash} alt="" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      className="ds-input tg-form-input"
                      placeholder="Digite o enunciado da atividade..."
                      aria-label={`Enunciado da pergunta ${index + 1}`}
                      value={task.prompt}
                      onChange={(e) => updateTask(task._localId, "prompt", e.target.value)}
                    />

                    <div className="tg-alternatives-section">
                      <span className="ds-label tg-label">Alternativas (marque a correta) *</span>
                      <div className="tg-alternatives-list">
                        {task.alternatives.map((alt, altIdx) => (
                          <div key={alt._localId} className="tg-alternative-row">
                            <label className="tg-alternative-radio">
                              <input
                                type="radio"
                                name={`correct-${task._localId}`}
                                checked={alt.isCorrect}
                                onChange={() =>
                                  markCorrectAlternative(task._localId, alt._localId)
                                }
                                aria-label={`Alternativa ${altIdx + 1} correta`}
                              />
                            </label>
                            <input
                              type="text"
                              className="ds-input tg-form-input tg-alternative-input"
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
                              className="tg-remove-alt-btn"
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
                        className="ds-btn ds-btn--ghost ds-btn--sm tg-add-alt-btn"
                        onClick={() => addTaskAlternative(task._localId)}
                      >
                        + Adicionar Alternativa
                      </button>
                    </div>

                    <div className="tg-media-section">
                      <span className="ds-label tg-label">Mídia (opcional)</span>
                      <div className="tg-media-controls">
                        {task.imageFile ? (
                          <span className="tg-media-badge">
                            <span className="tg-media-badge-text">🖼️ Imagem anexada</span>
                            <button
                              type="button"
                              className="tg-media-remove"
                              onClick={() => removeMedia(task._localId, "image")}
                              title="Remover imagem"
                              aria-label="Remover imagem"
                            >
                              ×
                            </button>
                          </span>
                        ) : (
                          <label className="tg-media-upload-btn">
                            {task.uploadingMedia === "image"
                              ? "Enviando imagem..."
                              : "+ Imagem"}
                            <input
                              type="file"
                              accept="image/*"
                              hidden
                              disabled={Boolean(task.uploadingMedia)}
                              onChange={(e) => {
                                handleMediaUpload(task._localId, "image", e.target.files[0]);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        )}
                        {task.audioFile ? (
                          <span className="tg-media-badge">
                            <span className="tg-media-badge-text">🎵 Áudio anexado</span>
                            <button
                              type="button"
                              className="tg-media-remove"
                              onClick={() => removeMedia(task._localId, "audio")}
                              title="Remover áudio"
                              aria-label="Remover áudio"
                            >
                              ×
                            </button>
                          </span>
                        ) : (
                          <label className="tg-media-upload-btn">
                            {task.uploadingMedia === "audio"
                              ? "Enviando áudio..."
                              : "+ Áudio"}
                            <input
                              type="file"
                              accept="audio/*"
                              hidden
                              disabled={Boolean(task.uploadingMedia)}
                              onChange={(e) => {
                                handleMediaUpload(task._localId, "audio", e.target.files[0]);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                <button type="button" className="tg-add-more-btn" onClick={addManualTask}>
                  + Adicionar Atividade
                </button>
              </div>
            )}
          </section>

          <div className="ds-action-bar tg-action-bar">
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
        )}
      </main>

      <AiAssistantModal
        isOpen={isAiModalOpen && mode === "new"}
        onClose={() => setIsAiModalOpen(false)}
        category={selectedCategory}
        onGenerated={addGeneratedTasks}
      />
    </div>
  );
}

export default CreateTaskGroupPage;
