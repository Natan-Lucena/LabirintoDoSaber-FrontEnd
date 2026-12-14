import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { useToast } from "../../components/ui/Toast";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import { messageFor, isRetryable } from "../../api/client";
import {
  getAnamneseTemplate,
  getAnamneseResponse,
  createAnamneseResponse,
  updateAnamneseResponse,
  uploadAnamneseFile,
  ANAMNESE_FILE_MAX_BYTES,
} from "../../api/anamnese";
import { formatDate } from "../../lib/dates";

const SAVE_MESSAGES = {
  MISSING_REQUIRED_ANSWER: "Resposta obrigatória",
  MISSING_TEXT_VALUE: "Informe o texto da resposta",
  MISSING_SELECTED_OPTION: "Escolha uma opção",
  MISSING_SELECTED_OPTIONS: "Escolha ao menos uma opção",
  MISSING_FILE_URL: "Envie o arquivo",
  INVALID_QUESTION_ID: "Pergunta inválida para este modelo",
  INVALID_OPTION_ID: "Opção inválida",
  403: "Você não tem acesso a esta anamnese.",
  default: "Não foi possível salvar a anamnese. Tente novamente.",
};

function FileUploadField({ value, onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadError("");
    if (file.size > ANAMNESE_FILE_MAX_BYTES) {
      setUploadError("O arquivo excede o limite de 10 MB.");
      e.target.value = "";
      return;
    }
    setUploading(true);
    try {
      const res = await uploadAnamneseFile(file);
      onUploaded(res.url);
    } catch (err) {
      setUploadError(
        messageFor(err, {
          FILE_REQUIRED: "Nenhum arquivo enviado.",
          default: "Erro ao fazer upload. Tente novamente.",
        })
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="ar-file-upload">
      <label className="ar-file-label">
        <input
          type="file"
          className="ar-file-input-hidden"
          onChange={handleFileChange}
          disabled={uploading}
        />
        <span className="ds-btn ds-btn--secondary ar-file-btn">
          {uploading ? "Enviando..." : "Selecionar arquivo"}
        </span>
      </label>
      {value && !uploading && (
        <a
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          className="ds-link ar-file-uploaded-link"
        >
          Arquivo enviado — ver
        </a>
      )}
      {uploadError && <span className="ar-file-error" role="alert">{uploadError}</span>}
    </div>
  );
}

function AnamneseResponder() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { templateId, studentId, responseId } = location.state || {};

  const [template, setTemplate] = useState(null);
  const [existing, setExisting] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [loading, setLoading] = useState(Boolean(templateId && studentId));
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const loadData = useCallback(async () => {
    if (!templateId || !studentId) return;
    setLoading(true);
    setLoadError(null);
    try {
      let tmpl;
      try {
        tmpl = await getAnamneseTemplate(templateId);
      } catch (err) {
        throw Object.assign(new Error("template load failed"), { kind: "template", err });
      }
      let resp = null;
      if (responseId) {
        try {
          resp = await getAnamneseResponse(responseId);
        } catch (err) {
          throw Object.assign(new Error("response load failed"), { kind: "response", err });
        }
      }
      setTemplate(tmpl);
      setExisting(resp);
      if (resp) {
        const initial = {};
        (resp.answers || []).forEach((a) => {
          if (a.questionType === "Descriptive") initial[a.questionId] = a.textValue || "";
          else if (a.questionType === "MultipleChoice") initial[a.questionId] = a.selectedOptionId || null;
          else if (a.questionType === "Checkbox") initial[a.questionId] = a.selectedOptionIds || [];
          else if (a.questionType === "FileUpload") initial[a.questionId] = a.fileUrl || "";
        });
        setFormValues(initial);
      }
    } catch (wrapped) {
      setLoadError(wrapped && wrapped.kind ? wrapped : { kind: "template", err: wrapped });
    } finally {
      setLoading(false);
    }
  }, [templateId, studentId, responseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const setFormValue = (questionId, value) => {
    setFormValues((prev) => ({ ...prev, [questionId]: value }));
  };

  const toggleCheckbox = (questionId, optionId, checked) => {
    setFormValues((prev) => {
      const current = Array.isArray(prev[questionId]) ? prev[questionId] : [];
      const next = checked
        ? [...current, optionId]
        : current.filter((id) => id !== optionId);
      return { ...prev, [questionId]: next };
    });
  };

  const validate = () => {
    const required = (template?.questions || []).filter((q) => q.required);
    for (const q of required) {
      const val = formValues[q.id];
      if (q.type === "Descriptive" && (!val || !String(val).trim())) {
        return `O campo "${q.text}" é obrigatório.`;
      }
      if (q.type === "MultipleChoice" && !val) {
        return `Selecione uma opção para: "${q.text}".`;
      }
      if (q.type === "Checkbox" && (!Array.isArray(val) || val.length === 0)) {
        return `Selecione ao menos uma opção para: "${q.text}".`;
      }
      if (q.type === "FileUpload" && (!val || !String(val).trim())) {
        return `Envie o arquivo para: "${q.text}".`;
      }
    }
    return null;
  };

  const buildAnswers = () => {
    return (template?.questions || [])
      .filter((q) => {
        const val = formValues[q.id];
        if (val === undefined || val === null || val === "") return false;
        if (q.type === "Checkbox" && (!Array.isArray(val) || val.length === 0)) return false;
        return true;
      })
      .map((q) => {
        const val = formValues[q.id];
        const base = { questionId: q.id };
        if (q.type === "Descriptive") return { ...base, textValue: val };
        if (q.type === "MultipleChoice") return { ...base, selectedOptionId: val };
        if (q.type === "Checkbox") return { ...base, selectedOptionIds: val };
        if (q.type === "FileUpload") return { ...base, fileUrl: val };
        return null;
      })
      .filter(Boolean);
  };

  const handleSave = async () => {
    setErrorMsg("");
    const validationError = validate();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSaving(true);
    try {
      const answers = buildAnswers();
      if (responseId) {
        await updateAnamneseResponse(responseId, { answers });
      } else {
        await createAnamneseResponse(templateId, { studentId, answers });
      }
      toast.success(responseId ? "Anamnese atualizada" : "Anamnese salva");
      navigate("/alunosDetails", { state: { studentId, openTab: "anamnese" } });
    } catch (err) {
      setErrorMsg(messageFor(err, SAVE_MESSAGES));
    } finally {
      setSaving(false);
    }
  };

  const shell = (content) => (
    <div className="ds-page ar-page">
      <Navbar activePage="students" />
      <main className="ds-container ds-container--narrow">{content}</main>
    </div>
  );

  if (!templateId || !studentId) {
    return shell(
      <ErrorState
        title="Abra a anamnese pela ficha do aluno."
        secondaryAction={{ label: "Ir para Alunos", onClick: () => navigate("/alunos") }}
      />
    );
  }

  if (loading) {
    return shell(<LoadingState message="Carregando formulário..." />);
  }

  if (loadError) {
    const isResp = loadError.kind === "response";
    const msg = messageFor(loadError.err, isResp
      ? {
          403: "Você não tem acesso a esta anamnese.",
          RESPONSE_NOT_FOUND: "Anamnese não encontrada.",
          404: "Anamnese não encontrada.",
          default: "Não foi possível carregar a anamnese.",
        }
      : {
          403: "Você não tem acesso a este modelo de anamnese.",
          404: "O modelo desta anamnese não foi encontrado.",
          default: "Não foi possível carregar a anamnese.",
        });
    return shell(
      <ErrorState
        title={msg}
        onRetry={isRetryable(loadError.err) ? loadData : undefined}
        secondaryAction={{ label: "Voltar", onClick: () => navigate(-1) }}
      />
    );
  }

  if (!template) {
    return shell(
      <ErrorState
        title="O modelo desta anamnese não foi encontrado."
        secondaryAction={{ label: "Voltar", onClick: () => navigate(-1) }}
      />
    );
  }

  const sortedQuestions = [...(template.questions || [])].sort((a, b) => a.order - b.order);

  return (
    <div className="ds-page ar-page">
      <Navbar activePage="students" />

      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button
              type="button"
              className="ds-back-link"
              onClick={() => navigate(-1)}
            >
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Anamnese</h1>
            {template.title && (
              <p className="ds-page-header__subtitle">{template.title}</p>
            )}
            {existing?.answeredAt && (
              <p className="ds-page-header__subtitle">
                Editando a resposta de {formatDate(existing.answeredAt)}
              </p>
            )}
          </div>
        </header>

        {errorMsg && (
          <div className="ar-error" role="alert">
            {errorMsg}
          </div>
        )}

        <div className="ar-questions-list">
          {sortedQuestions.map((q) => (
            <div key={q.id} className="ds-card ar-question">
              <p className="ar-question-text">
                {q.text}
                {q.required && <span className="ar-required"> *</span>}
              </p>

              {q.type === "Descriptive" && (
                <textarea
                  className="ds-textarea ar-textarea"
                  placeholder="Descrição..."
                  aria-label={q.text}
                  rows={3}
                  value={formValues[q.id] || ""}
                  onChange={(e) => setFormValue(q.id, e.target.value)}
                />
              )}

              {q.type === "MultipleChoice" && (
                <div className="ar-options">
                  {(q.options || []).map((opt) => (
                    <label key={opt.id} className="ar-option-label">
                      <input
                        type="radio"
                        name={q.id}
                        value={opt.id}
                        checked={formValues[q.id] === opt.id}
                        onChange={() => setFormValue(q.id, opt.id)}
                      />
                      <span>{opt.text}</span>
                    </label>
                  ))}
                </div>
              )}

              {q.type === "Checkbox" && (
                <div className="ar-options">
                  {(q.options || []).map((opt) => (
                    <label key={opt.id} className="ar-option-label">
                      <input
                        type="checkbox"
                        checked={(formValues[q.id] || []).includes(opt.id)}
                        onChange={(e) => toggleCheckbox(q.id, opt.id, e.target.checked)}
                      />
                      <span>{opt.text}</span>
                    </label>
                  ))}
                </div>
              )}

              {q.type === "FileUpload" && (
                <FileUploadField
                  value={formValues[q.id] || null}
                  onUploaded={(url) => setFormValue(q.id, url)}
                />
              )}
            </div>
          ))}
        </div>

        <div className="ds-action-bar ar-action-bar">
          {errorMsg && (
            <p className="ar-action-error" aria-hidden="true">
              {errorMsg}
            </p>
          )}
          <button
            className="ds-btn ds-btn--primary ds-btn--lg ar-save-btn"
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

export default AnamneseResponder;
