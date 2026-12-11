import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import iconTrash from "../../assets/images/trash.png";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import {
  getAnamneseTemplate,
  createAnamneseTemplate,
  updateAnamneseTemplate,
  deleteAnamneseTemplate,
} from "../../api/anamnese";
import { getApiError, messageFor, isRetryable } from "../../api/client";


const TYPE_LABELS = {
  Descriptive: "Campo Descritivo (Texto)",
  MultipleChoice: "Múltipla Escolha",
  Checkbox: "Caixas de Seleção",
  FileUpload: "Envio de Arquivo",
};

const OPTION_TYPES = ["MultipleChoice", "Checkbox"];

let localIdCounter = 0;
function newLocalId() {
  return `local_${++localIdCounter}`;
}

const GripHandle = () => (
  <svg
    className="anamnese-form-grip-icon"
    width="10"
    height="2"
    viewBox="0 0 6 9"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <circle cx="1.5" cy="1.5" r="0.75" fill="currentColor" />
    <circle cx="4.5" cy="1.5" r="0.75" fill="currentColor" />
    <circle cx="1.5" cy="4.5" r="0.75" fill="currentColor" />
    <circle cx="4.5" cy="4.5" r="0.75" fill="currentColor" />
    <circle cx="1.5" cy="7.5" r="0.75" fill="currentColor" />
    <circle cx="4.5" cy="7.5" r="0.75" fill="currentColor" />
  </svg>
);

function AnamneseFormPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const confirm = useConfirm();
  const templateId = location.state?.templateId;
  const isEditMode = Boolean(templateId);

  const [pageTitle, setPageTitle] = useState(
    isEditMode ? "" : "Criar formulário",
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [loadError, setLoadError] = useState(null);

  // Drag state
  const dragIndex = useRef(null);
  const canDragRef = useRef(false);
  const [dragOverIndex, setDragOverIndex] = useState(null);

  const loadTemplate = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await getAnamneseTemplate(templateId);
      setPageTitle(data.title);
      setTitle(data.title);
      setDescription(data.description || "");
      setQuestions(
        (data.questions || []).map((q) => ({
          _localId: newLocalId(),
          text: q.text,
          type: q.type,
          required: q.required,
          options: (q.options || []).map((opt) => ({
            _localId: newLocalId(),
            text: opt.text,
          })),
        })),
      );
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, [templateId]);

  useEffect(() => {
    if (isEditMode) loadTemplate();
  }, [isEditMode, loadTemplate]);

  // ── Drag handlers ──────────────────────────────────────────────────────────

  const handleDragStart = (e, index) => {
    if (!canDragRef.current) {
      e.preventDefault();
      return;
    }
    dragIndex.current = index;
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverIndex !== index) setDragOverIndex(index);
  };

  // Reordenação compartilhada pelo drag (desktop) e pelos botões subir/descer (touch)
  const moveQuestion = (from, to) => {
    setQuestions((prev) => {
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const handleDrop = (e, index) => {
    e.preventDefault();
    const from = dragIndex.current;
    if (from === null || from === index) {
      setDragOverIndex(null);
      return;
    }
    moveQuestion(from, index);
    dragIndex.current = null;
    canDragRef.current = false;
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    dragIndex.current = null;
    canDragRef.current = false;
    setDragOverIndex(null);
  };

  // ── Question / option mutations ────────────────────────────────────────────

  const addQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        _localId: newLocalId(),
        text: "",
        type: "Descriptive",
        required: false,
        options: [],
      },
    ]);
  };

  const removeQuestion = (localId) => {
    setQuestions((prev) => prev.filter((q) => q._localId !== localId));
  };

  const updateQuestion = (localId, field, value) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q._localId !== localId) return q;
        const updated = { ...q, [field]: value };
        if (field === "type" && !OPTION_TYPES.includes(value)) {
          updated.options = [];
        }
        return updated;
      }),
    );
  };

  const addOption = (questionLocalId) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q._localId !== questionLocalId) return q;
        return {
          ...q,
          options: [...q.options, { _localId: newLocalId(), text: "" }],
        };
      }),
    );
  };

  const updateOption = (questionLocalId, optLocalId, text) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q._localId !== questionLocalId) return q;
        return {
          ...q,
          options: q.options.map((opt) =>
            opt._localId === optLocalId ? { ...opt, text } : opt,
          ),
        };
      }),
    );
  };

  const removeOption = (questionLocalId, optLocalId) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q._localId !== questionLocalId) return q;
        return {
          ...q,
          options: q.options.filter((opt) => opt._localId !== optLocalId),
        };
      }),
    );
  };

  // ── Validation & save ─────────────────────────────────────────────────────

  const validate = () => {
    if (!title.trim()) {
      setErrorMsg("O título do formulário é obrigatório.");
      return false;
    }
    if (questions.length === 0) {
      setErrorMsg("Adicione pelo menos uma pergunta");
      return false;
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) {
        setErrorMsg(`A pergunta ${i + 1} está sem texto.`);
        return false;
      }
      if (OPTION_TYPES.includes(q.type)) {
        const filledOpts = q.options.filter((o) => o.text.trim());
        if (filledOpts.length < 2) {
          setErrorMsg(
            `A pergunta ${i + 1} (${TYPE_LABELS[q.type]}) precisa de pelo menos 2 opções.`,
          );
          return false;
        }
      }
    }
    return true;
  };

  const buildPayload = () => ({
    title: title.trim(),
    description: description.trim() || undefined,
    questions: questions.map((q) => {
      const base = { text: q.text.trim(), type: q.type, required: q.required };
      if (OPTION_TYPES.includes(q.type)) {
        base.options = q.options
          .filter((o) => o.text.trim())
          .map((o) => ({ text: o.text.trim() }));
      }
      return base;
    }),
  });

  const handleSave = async () => {
    setErrorMsg("");
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = buildPayload();
      if (isEditMode) {
        await updateAnamneseTemplate(templateId, payload);
      } else {
        await createAnamneseTemplate(payload);
      }
      toast.success("Modelo salvo");
      navigate("/anamnese");
    } catch (error) {
      setErrorMsg(
        messageFor(error, {
          TEMPLATE_HAS_RESPONSES:
            "Este modelo já tem respostas e não pode ser alterado.",
          403: "Você não tem acesso a este modelo.",
          400: "Revise os campos do modelo.",
          default: "Erro ao salvar o formulário. Tente novamente.",
        }),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Excluir modelo?",
      message: `Tem certeza que deseja excluir o modelo "${title}"? Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteAnamneseTemplate(templateId);
      toast.success("Modelo excluído");
      navigate("/anamnese");
    } catch (error) {
      setErrorMsg(
        messageFor(error, {
          TEMPLATE_HAS_RESPONSES:
            "Este modelo já possui respostas vinculadas e não pode ser excluído.",
          403: "Você não tem acesso a este modelo.",
          default: "Erro ao excluir o formulário. Tente novamente.",
        }),
      );
    }
  };

  if (loading) {
    return (
      <div className="ds-page anamnese-form-page">
        <Navbar activePage="anamnese" />
        <main className="ds-container ds-container--narrow">
          <LoadingState message="Carregando..." />
        </main>
      </div>
    );
  }

  if (loadError) {
    const status = getApiError(loadError).status;
    const title403 = "Você não tem acesso a este modelo.";
    const errTitle =
      status === 403
        ? title403
        : status === 404
          ? "Modelo não encontrado."
          : "Não foi possível carregar o modelo.";
    return (
      <div className="ds-page anamnese-form-page">
        <Navbar activePage="anamnese" />
        <main className="ds-container ds-container--narrow">
          <ErrorState
            title={errTitle}
            onRetry={isRetryable(loadError) ? loadTemplate : undefined}
            secondaryAction={{ label: "Voltar", onClick: () => navigate("/anamnese") }}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="ds-page anamnese-form-page">
      <Navbar activePage="anamnese" />

      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button
              type="button"
              className="ds-back-link"
              onClick={() => navigate("/anamnese")}
            >
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">{pageTitle}</h1>
          </div>
          {isEditMode && (
            <div className="ds-page-header__actions">
              <button
                className="ds-btn ds-btn--danger-soft"
                onClick={handleDelete}
              >
                <img
                  src={iconTrash}
                  alt=""
                  className="anamnese-form-btn-img"
                />
                Excluir Modelo
              </button>
            </div>
          )}
        </header>

        {errorMsg && (
          <div className="anamnese-form-error" role="alert">
            {errorMsg}
          </div>
        )}

        {/* Template info section */}
        <section className="ds-card anamnese-form-info">
          <h2 className="anamnese-form-section-title">Informações do Modelo</h2>
          <div className="ds-field">
            <label className="ds-label" htmlFor="anamnese-form-title">
              Título do Formulário *
            </label>
            <input
              id="anamnese-form-title"
              type="text"
              className="ds-input"
              placeholder="Ex: Anamnese Autismo Infantil"
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="ds-field">
            <label className="ds-label" htmlFor="anamnese-form-description">
              Descrição (opcional)
            </label>
            <textarea
              id="anamnese-form-description"
              className="ds-textarea"
              placeholder="Descreva o objetivo deste formulário..."
              value={description}
              maxLength={1000}
              rows={4}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </section>

        {/* Questions section */}
        <section className="anamnese-form-questions">
          <div className="anamnese-form-questions-header">
            <h2 className="anamnese-form-section-title">
              Perguntas ({questions.length})
            </h2>
            <button
              className="ds-btn ds-btn--secondary anamnese-form-add-question"
              onClick={addQuestion}
            >
              + Adicionar Pergunta
            </button>
          </div>

          {questions.length === 0 ? (
            <div className="anamnese-form-questions-empty">
              <p>Nenhuma pergunta adicionada</p>
              <span>Clique em "Adicionar Pergunta" para começar</span>
            </div>
          ) : (
            <div className="anamnese-form-questions-list">
              {questions.map((q, index) => (
                <div
                  key={q._localId}
                  className={[
                    "ds-card anamnese-form-q",
                    dragOverIndex === index && dragIndex.current !== index
                      ? "anamnese-form-q--drag-over"
                      : "",
                    dragIndex.current === index
                      ? "anamnese-form-q--dragging"
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  draggable={true}
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDrop={(e) => handleDrop(e, index)}
                  onDragEnd={handleDragEnd}
                >
                  <div className="anamnese-form-q-top">
                    {/* Grip handle — ativa o drag apenas quando arrastado daqui */}
                    <span
                      className="anamnese-form-grip-handle"
                      onMouseDown={() => {
                        canDragRef.current = true;
                      }}
                      onMouseUp={() => {
                        canDragRef.current = false;
                      }}
                    >
                      <GripHandle />
                    </span>
                    <span className="anamnese-form-q-label">
                      Pergunta {index + 1}
                    </span>
                    <div className="anamnese-form-q-move">
                      <button
                        type="button"
                        className="ds-btn ds-btn--secondary ds-btn--icon anamnese-form-icon-btn"
                        onClick={() => moveQuestion(index, index - 1)}
                        disabled={index === 0}
                        title="Mover pergunta para cima"
                        aria-label="Mover pergunta para cima"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polyline points="6 15 12 9 18 15" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="ds-btn ds-btn--secondary ds-btn--icon anamnese-form-icon-btn"
                        onClick={() => moveQuestion(index, index + 1)}
                        disabled={index === questions.length - 1}
                        title="Mover pergunta para baixo"
                        aria-label="Mover pergunta para baixo"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>
                    </div>
                    <button
                      className="ds-btn ds-btn--danger-soft ds-btn--icon anamnese-form-icon-btn"
                      onClick={() => removeQuestion(q._localId)}
                      title="Remover pergunta"
                      aria-label="Remover pergunta"
                    >
                      <img
                        src={iconTrash}
                        alt=""
                        className="anamnese-form-btn-img"
                      />
                    </button>
                  </div>

                  <input
                    type="text"
                    className="ds-input"
                    placeholder="Digite a pergunta..."
                    aria-label={`Texto da pergunta ${index + 1}`}
                    value={q.text}
                    onChange={(e) =>
                      updateQuestion(q._localId, "text", e.target.value)
                    }
                  />

                  <div className="anamnese-form-q-controls">
                    <div className="ds-field anamnese-form-q-type">
                      <label
                        className="ds-label"
                        htmlFor={`anamnese-form-type-${q._localId}`}
                      >
                        Tipo de Resposta
                      </label>
                      <select
                        id={`anamnese-form-type-${q._localId}`}
                        className="ds-select"
                        value={q.type}
                        onChange={(e) =>
                          updateQuestion(q._localId, "type", e.target.value)
                        }
                      >
                        {Object.entries(TYPE_LABELS).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="anamnese-form-required">
                      <input
                        type="checkbox"
                        checked={q.required}
                        onChange={(e) =>
                          updateQuestion(
                            q._localId,
                            "required",
                            e.target.checked,
                          )
                        }
                      />
                      Resposta obrigatória
                    </label>
                  </div>

                  {q.type === "Descriptive" && (
                    <textarea
                      className="ds-textarea anamnese-form-preview"
                      placeholder="O profissional preencherá este campo com texto livre..."
                      aria-label="Pré-visualização do campo descritivo"
                      disabled
                      rows={2}
                    />
                  )}

                  {OPTION_TYPES.includes(q.type) && (
                    <div className="anamnese-form-options">
                      <span className="ds-label">
                        {q.type === "MultipleChoice"
                          ? "Opções de Seleção"
                          : "Opções de Marcação"}
                      </span>
                      <div className="anamnese-form-options-list">
                        {q.options.map((opt, optIdx) => (
                          <div
                            key={opt._localId}
                            className="anamnese-form-option-row"
                          >
                            <span className="anamnese-form-option-num">
                              {optIdx + 1}.
                            </span>
                            <input
                              type="text"
                              className="ds-input anamnese-form-option-input"
                              placeholder={`Opção ${optIdx + 1}`}
                              aria-label={`Opção ${optIdx + 1}`}
                              value={opt.text}
                              onChange={(e) =>
                                updateOption(
                                  q._localId,
                                  opt._localId,
                                  e.target.value,
                                )
                              }
                            />
                            <button
                              className="ds-btn ds-btn--danger-soft ds-btn--icon anamnese-form-icon-btn"
                              onClick={() =>
                                removeOption(q._localId, opt._localId)
                              }
                              title="Remover opção"
                              aria-label="Remover opção"
                            >
                              <img
                                src={iconTrash}
                                alt=""
                                className="anamnese-form-btn-img"
                              />
                            </button>
                          </div>
                        ))}
                      </div>
                      <button
                        className="ds-btn ds-btn--ghost anamnese-form-add-option"
                        onClick={() => addOption(q._localId)}
                      >
                        + Adicionar Opção
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="ds-action-bar">
          <button
            className="ds-btn ds-btn--primary"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </main>
    </div>
  );
}

export default AnamneseFormPage;
