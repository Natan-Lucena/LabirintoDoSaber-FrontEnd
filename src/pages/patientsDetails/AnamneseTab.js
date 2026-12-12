import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/client";
import AnamneseAiSummary from "../../features/evolution/AnamneseAiSummary";
import editIcon from "../../assets/images/editar-perfil-icon.png";
import { formatLongDate } from "./helpers";

const enc = encodeURIComponent;

function AnswerView({ question, answer }) {
  if (!answer) return "—";
  const q = question;
  if (q.type === "Descriptive") return answer.textValue || "—";
  if (q.type === "MultipleChoice") {
    const opt = (q.options || []).find((o) => o.id === answer.selectedOptionId);
    return opt ? opt.text : "—";
  }
  if (q.type === "Checkbox") {
    const texts = (answer.selectedOptionIds || [])
      .map((id) => {
        const opt = (q.options || []).find((o) => o.id === id);
        return opt ? opt.text : id;
      })
      .join(", ");
    return texts || "—";
  }
  if (q.type === "FileUpload") {
    return answer.fileUrl ? (
      <a href={answer.fileUrl} target="_blank" rel="noopener noreferrer" className="ad-an-file-link">
        Ver arquivo
      </a>
    ) : (
      "—"
    );
  }
  return "—";
}

export default function AnamneseTab({ student, studentId, canEdit, professionalName }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [responses, setResponses] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!studentId) return undefined;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [templatesRes, responsesRes] = await Promise.all([
          api.get("/anamnese/templates"),
          api.get(`/anamnese/responses/student/${enc(studentId)}`).catch(() => ({ data: [] })),
        ]);
        if (cancelled) return;
        const tpls = Array.isArray(templatesRes.data) ? templatesRes.data : [];
        setTemplates(tpls);
        setResponses(Array.isArray(responsesRes.data) ? responsesRes.data : []);
        const persistedId = localStorage.getItem(`anamnese_template_${studentId}`);
        if (persistedId) {
          setSelectedTemplateId(persistedId);
          setSelectedTemplate(tpls.find((t) => t.id === persistedId) || null);
        }
      } catch (err) {
        // The selector simply stays empty.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  const selectTemplate = (templateId) => {
    setSelectedTemplateId(templateId);
    setSelectedTemplate(templates.find((t) => t.id === templateId) || null);
    localStorage.setItem(`anamnese_template_${studentId}`, templateId);
    setDropdownOpen(false);
    setSearch("");
  };

  const changeTemplate = () => {
    setSelectedTemplateId(null);
    setSelectedTemplate(null);
    setDropdownOpen(false);
    setSearch("");
    localStorage.removeItem(`anamnese_template_${studentId}`);
  };

  const current = selectedTemplateId
    ? responses.find((r) => r.templateId === selectedTemplateId) || null
    : null;
  const filtered = templates.filter((t) => t.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="ad-stack">
      <AnamneseAiSummary student={student} />
      <div className="ds-card ad-panel">
        {loading ? (
          <p className="ad-empty">Carregando...</p>
        ) : !selectedTemplateId ? (
          <div className="ad-an-selector">
            <h3 className="ad-an-selector-title">Selecionar Modelo de Anamnese</h3>
            <p className="ad-an-selector-subtitle">Escolha qual protocolo clínico aplicar para este paciente</p>
            <div
              className="ad-an-dropdown-wrapper"
              onKeyDown={(e) => {
                if (e.key === "Escape" && dropdownOpen) {
                  e.stopPropagation();
                  setDropdownOpen(false);
                }
              }}
            >
              <button
                type="button"
                className="ad-an-dropdown-trigger"
                onClick={() => setDropdownOpen((o) => !o)}
                aria-haspopup="listbox"
                aria-expanded={dropdownOpen}
              >
                <span>Buscar modelo de anamnese...</span>
                <svg className="ad-an-dropdown-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {dropdownOpen && (
                <div className="ad-an-dropdown-menu">
                  <input
                    className="ad-an-dropdown-search"
                    type="text"
                    placeholder="Pesquisar..."
                    aria-label="Pesquisar modelo de anamnese"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    autoFocus
                  />
                  <div className="ad-an-dropdown-list" role="listbox" aria-label="Modelos de anamnese">
                    {filtered.map((t) => (
                      <div
                        key={t.id}
                        className="ad-an-dropdown-item"
                        onClick={() => selectTemplate(t.id)}
                        role="option"
                        aria-selected={false}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            selectTemplate(t.id);
                          }
                        }}
                      >
                        <span className="ad-an-dropdown-item-title">{t.title}</span>
                        {t.description && <span className="ad-an-dropdown-item-desc">{t.description}</span>}
                      </div>
                    ))}
                    {filtered.length === 0 && <div className="ad-an-dropdown-empty">Nenhum modelo encontrado</div>}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="ad-an-view-header">
              <div className="ad-an-view-header-left">
                <h3 className="ad-an-view-title">{(selectedTemplate && selectedTemplate.title) || "Anamnese"}</h3>
                {!current && (
                  <button type="button" className="ad-an-change-btn" onClick={changeTemplate}>
                    Trocar modelo
                  </button>
                )}
              </div>
              {canEdit && (
                <button
                  type="button"
                  className="ds-btn ds-btn--primary ad-an-edit"
                  onClick={() =>
                    navigate("/anamnese/responder", {
                      state: {
                        templateId: selectedTemplateId,
                        studentId,
                        responseId: (current && current.id) || null,
                      },
                    })
                  }
                >
                  <img src={editIcon} alt="" className="ad-btn-icon ad-btn-icon--dark" />
                  {current ? "Editar Anamnese" : "Preencher Anamnese"}
                </button>
              )}
            </div>

            {current && (
              <div className="ad-an-info-bar">
                <span>
                  <strong>Última atualização:</strong> {formatLongDate(current.answeredAt)}
                </span>
                <span>
                  <strong>Profissional:</strong> {professionalName || "—"}
                </span>
              </div>
            )}

            {!current && (
              <p className="ad-empty">
                {canEdit
                  ? 'Nenhuma resposta registrada. Clique em "Preencher Anamnese" para começar.'
                  : "Nenhuma resposta registrada."}
              </p>
            )}

            {current && selectedTemplate && (
              <div className="ad-an-questions-view">
                {[...(selectedTemplate.questions || [])]
                  .sort((a, b) => a.order - b.order)
                  .map((q) => {
                    const answer = (current.answers || []).find((a) => a.questionId === q.id);
                    return (
                      <div key={q.id} className="ad-an-q-row">
                        <div className="ad-an-q-text">{q.text}</div>
                        <div className="ad-an-q-answer">
                          <AnswerView question={q} answer={answer} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
