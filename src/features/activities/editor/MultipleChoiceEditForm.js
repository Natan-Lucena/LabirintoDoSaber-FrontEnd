// Edit form for multipleChoice / multipleChoiceWithMedia. The update body is
// built exactly like the mobile NewTaskScreen.tsx (changed fields only; media
// removal sends null; `type` only flips between the two multiple-choice types).
import React, { useEffect, useRef, useState } from "react";
import { updateTask, uploadTaskMedia, MAX_MEDIA_SIZE_BYTES, MEDIA_TOO_LARGE_MESSAGE } from "../../../api/tasks";
import { messageFor } from "../../../api/client";
import { useToast } from "../../../components/ui/Toast";
import { CATEGORY_OPTIONS, CONTENT_ERROR_FALLBACKS } from "../taskUtils";
import { Field, TextField } from "./controls";
import "./style.css";

const MAX_ALTERNATIVES = 4;
const MIN_ALTERNATIVES = 2;
const MAX_MC_PROMPT = 500;

export const MC_ERROR_FALLBACKS = {
  ...CONTENT_ERROR_FALLBACKS,
  TEXT_TASK_CANNOT_HAVE_MEDIA: "Uma atividade de texto não pode conter imagem ou áudio.",
  MEDIA_TASK_REQUIRES_IMAGE_OR_AUDIO: "Adicione uma imagem ou um áudio para a atividade com mídia.",
  AT_LEAST_ONE_ALTERNATIVE_MUST_BE_CORRECT: "Marque pelo menos uma alternativa correta.",
  INVALID_ALTERNATIVES_FORMAT: "Revise as alternativas antes de salvar.",
  default: "Não foi possível salvar a atividade. Tente novamente.",
};

let altCounter = 0;
const altKey = () => `alt-${++altCounter}`;

/** [{ text, isCorrect }] with the empty ones dropped — what the mobile submits. */
function alternativesFrom(rows) {
  return rows
    .map((row) => ({ text: row.text.trim(), isCorrect: row.isCorrect }))
    .filter((alternative) => alternative.text.length > 0);
}

function sameAlternatives(left, right) {
  return (
    left.length === right.length &&
    left.every((alt, index) => right[index] && alt.text === right[index].text && alt.isCorrect === Boolean(right[index].isCorrect))
  );
}

function usePreview(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return undefined;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

/** Current / new media of one kind with remove + undo (nothing is sent before Save). */
function McMediaField({ kind, label, currentUrl, file, removed, onPick, onRemove, onUndo, disabled, error }) {
  const isImage = kind === "image";
  const preview = usePreview(file);
  const word = isImage ? "imagem" : "áudio";
  const inputRef = useRef(null);
  return (
    <div className="aed-media">
      <span className="ds-label">{label}</span>
      {currentUrl && removed ? (
        <div className="aed-media__current">
          <span className="aed-media__removed">{isImage ? "A imagem será removida ao salvar." : "O áudio será removido ao salvar."}</span>
          <button
            type="button"
            className="ds-btn ds-btn--ghost ds-btn--sm"
            aria-label={`Desfazer remoção d${isImage ? "a" : "o"} ${word}`}
            disabled={disabled}
            onClick={onUndo}
          >
            Desfazer
          </button>
        </div>
      ) : null}
      {currentUrl && !removed && !file ? (
        <div className="aed-media__current">
          {isImage ? (
            <img className="aed-media__img" src={currentUrl} alt={`${isImage ? "Imagem" : "Áudio"} atual`} />
          ) : (
            <audio className="aed-media__audio" controls src={currentUrl} aria-label="Áudio atual" />
          )}
          <button
            type="button"
            className="ds-btn ds-btn--ghost ds-btn--sm"
            aria-label={`Remover ${word}`}
            disabled={disabled}
            onClick={onRemove}
          >
            {`Remover ${word}`}
          </button>
        </div>
      ) : null}
      {file ? (
        <div className="aed-media__current">
          {preview && isImage ? <img className="aed-media__img" src={preview} alt="Prévia da nova imagem" /> : null}
          {preview && !isImage ? <audio className="aed-media__audio" controls src={preview} aria-label="Prévia do novo áudio" /> : null}
          <span className="aed-media__name">{file.name}</span>
          <button
            type="button"
            className="ds-btn ds-btn--ghost ds-btn--sm"
            aria-label={`Descartar ${word} escolhid${isImage ? "a" : "o"}`}
            disabled={disabled}
            onClick={() => onPick(null)}
          >
            Remover
          </button>
        </div>
      ) : null}
      <div className="aed-media__pick">
        <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" disabled={disabled} onClick={() => inputRef.current && inputRef.current.click()}>
          {file || (currentUrl && !removed) ? `Trocar ${word}` : `Escolher ${word}`}
        </button>
        <input
          ref={inputRef}
          className="aed-media__input"
          type="file"
          accept={isImage ? "image/*" : "audio/*"}
          tabIndex={-1}
          aria-label={label}
          onChange={(e) => {
            const picked = e.target.files && e.target.files[0];
            e.target.value = "";
            if (picked) onPick(picked);
          }}
        />
      </div>
      {error ? <p className="ds-field__error">{error}</p> : null}
    </div>
  );
}

export default function MultipleChoiceEditForm({ task, onCancel, onSaved }) {
  const toast = useToast();
  const [prompt, setPrompt] = useState(task.prompt || "");
  const [category, setCategory] = useState(task.category || "");
  const [rows, setRows] = useState(() => {
    const initial = (task.alternatives || []).map((a) => ({ key: altKey(), text: a.text, isCorrect: Boolean(a.isCorrect) }));
    while (initial.length < MIN_ALTERNATIVES) initial.push({ key: altKey(), text: "", isCorrect: false });
    return initial;
  });
  const [imageFile, setImageFile] = useState(null);
  const [audioFile, setAudioFile] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [removeAudio, setRemoveAudio] = useState(false);
  const [mediaErrors, setMediaErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState("");
  const [stage, setStage] = useState("idle");
  const [focusTick, setFocusTick] = useState(0);
  const formRef = useRef(null);
  const bannerRef = useRef(null);
  const savingRef = useRef(false);
  const pending = stage !== "idle";

  const filled = alternativesFrom(rows);
  const errors = {};
  const trimmed = prompt.trim();
  if (!trimmed) errors.prompt = "Informe o enunciado";
  else if (trimmed.length > MAX_MC_PROMPT) errors.prompt = `Use até ${MAX_MC_PROMPT} caracteres`;
  if (!category) errors.category = "Escolha a categoria";
  if (filled.length < MIN_ALTERNATIVES) errors.alternatives = "Preencha pelo menos 2 alternativas";
  else if (filled.filter((a) => a.isCorrect).length !== 1) errors.alternatives = "Marque exatamente 1 alternativa correta";

  useEffect(() => {
    if (!focusTick || !formRef.current) return;
    const el = formRef.current.querySelector('[aria-invalid="true"], [data-aed-invalid="true"]');
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.focus({ preventScroll: true });
    }
  }, [focusTick]);

  useEffect(() => {
    if (formError && bannerRef.current) bannerRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [formError]);

  const pickMedia = (kind, file) => {
    const key = kind === "image" ? "image" : "audio";
    if (file && file.size > MAX_MEDIA_SIZE_BYTES) {
      setMediaErrors((cur) => ({ ...cur, [key]: MEDIA_TOO_LARGE_MESSAGE }));
      return;
    }
    setMediaErrors((cur) => ({ ...cur, [key]: "" }));
    if (kind === "image") setImageFile(file);
    else setAudioFile(file);
  };

  const patchRow = (key, patch) => setRows((cur) => cur.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const markCorrect = (key) => setRows((cur) => cur.map((row) => ({ ...row, isCorrect: row.key === key })));
  const removeRow = (key) => setRows((cur) => cur.filter((row) => row.key !== key));

  const save = async () => {
    if (savingRef.current) return;
    setSubmitted(true);
    setFormError("");
    if (Object.keys(errors).length > 0) {
      setFocusTick((t) => t + 1);
      return;
    }
    savingRef.current = true;
    setStage(imageFile || audioFile ? "uploading" : "saving");
    try {
      const submittedAlternatives = alternativesFrom(rows);
      const imageUrl = imageFile ? await uploadTaskMedia(imageFile) : undefined;
      const audioUrl = audioFile ? await uploadTaskMedia(audioFile) : undefined;
      setStage("saving");
      const input = { id: task.id };
      if (trimmed !== task.prompt) input.prompt = trimmed;
      if (category !== task.category) input.category = category;
      if (!sameAlternatives(submittedAlternatives, task.alternatives || [])) input.alternatives = submittedAlternatives;
      if (imageUrl) input.imageFile = imageUrl;
      else if (removeImage && task.imageFile) input.imageFile = null;
      if (audioUrl) input.audioFile = audioUrl;
      else if (removeAudio && task.audioFile) input.audioFile = null;
      const keepsImage = Boolean(imageUrl) || (!removeImage && Boolean(task.imageFile));
      const keepsAudio = Boolean(audioUrl) || (!removeAudio && Boolean(task.audioFile));
      if (imageUrl || audioUrl) input.type = "multipleChoiceWithMedia";
      else if (!keepsImage && !keepsAudio && (input.imageFile === null || input.audioFile === null)) input.type = "multipleChoice";
      if (Object.keys(input).length === 1) {
        toast.info("Nenhuma alteração para salvar.");
        return;
      }
      await updateTask(input);
      toast.success("Atividade atualizada.");
      onSaved(task);
    } catch (err) {
      if (err && (err.isFileTooLarge || err.code === "FILE_TOO_LARGE")) setFormError(MEDIA_TOO_LARGE_MESSAGE);
      else {
        setFormError(messageFor(err, MC_ERROR_FALLBACKS));
      }
    } finally {
      savingRef.current = false;
      setStage("idle");
    }
  };

  const showErr = (key) => (submitted ? errors[key] : undefined);

  return (
    <form
      ref={formRef}
      className="aed-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {formError ? (
        <div className="aed-banner" role="alert" ref={bannerRef}>
          {formError}
        </div>
      ) : null}

      <section className="ds-card aed-card" aria-label="Dados da atividade">
        <TextField
          label="Enunciado"
          required
          multiline
          value={prompt}
          onChange={setPrompt}
          error={showErr("prompt")}
          maxLength={MAX_MC_PROMPT}
          disabled={pending}
        />
        <Field label="Categoria" required error={showErr("category")}>
          {(aria) => (
            <select {...aria} className="ds-select" value={category} disabled={pending} onChange={(e) => setCategory(e.target.value)}>
              <option value="" disabled>
                Escolha a categoria
              </option>
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </section>

      <section className="ds-card aed-card" aria-label="Alternativas">
        <div className="aed-group">
          <h2 className="aed-section-title" id="aed-alt-title">
            Alternativas (marque a correta)
          </h2>
          <div
            className="aed-alts"
            role="radiogroup"
            aria-labelledby="aed-alt-title"
            aria-invalid={showErr("alternatives") ? "true" : undefined}
            data-aed-invalid={showErr("alternatives") ? "true" : undefined}
            tabIndex={showErr("alternatives") ? -1 : undefined}
          >
            {rows.map((row, index) => (
              <div key={row.key} className="aed-alt">
                <label className="aed-alt__radio">
                  <input
                    type="radio"
                    name="aed-mc-correct"
                    checked={row.isCorrect}
                    disabled={pending}
                    onChange={() => markCorrect(row.key)}
                    aria-label={`Alternativa ${index + 1} correta`}
                  />
                </label>
                <input
                  type="text"
                  className="ds-input"
                  value={row.text}
                  placeholder={`Alternativa ${index + 1}`}
                  aria-label={`Texto da alternativa ${index + 1}`}
                  disabled={pending}
                  onChange={(e) => patchRow(row.key, { text: e.target.value })}
                />
                {rows.length > MIN_ALTERNATIVES ? (
                  <button
                    type="button"
                    className="ds-btn ds-btn--danger-soft ds-btn--sm"
                    aria-label={`Remover alternativa ${index + 1}`}
                    disabled={pending}
                    onClick={() => removeRow(row.key)}
                  >
                    Remover
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
          {showErr("alternatives") ? <p className="ds-field__error">{showErr("alternatives")}</p> : null}
          {rows.length < MAX_ALTERNATIVES ? (
            <button
              type="button"
              className="ds-btn ds-btn--secondary aed-add"
              disabled={pending}
              onClick={() => setRows((cur) => [...cur, { key: altKey(), text: "", isCorrect: false }])}
            >
              Adicionar alternativa
            </button>
          ) : null}
        </div>
      </section>

      <section className="ds-card aed-card" aria-label="Mídia de apoio">
        <div className="aed-group">
          <h2 className="aed-section-title">Mídia de apoio</h2>
          <McMediaField
            kind="image"
            label="Imagem"
            currentUrl={task.imageFile}
            file={imageFile}
            removed={removeImage}
            onPick={(file) => {
              pickMedia("image", file);
              if (file) setRemoveImage(false);
            }}
            onRemove={() => {
              setRemoveImage(true);
              setImageFile(null);
            }}
            onUndo={() => setRemoveImage(false)}
            disabled={pending}
            error={mediaErrors.image}
          />
          <McMediaField
            kind="audio"
            label="Áudio"
            currentUrl={task.audioFile}
            file={audioFile}
            removed={removeAudio}
            onPick={(file) => {
              pickMedia("audio", file);
              if (file) setRemoveAudio(false);
            }}
            onRemove={() => {
              setRemoveAudio(true);
              setAudioFile(null);
            }}
            onUndo={() => setRemoveAudio(false)}
            disabled={pending}
            error={mediaErrors.audio}
          />
        </div>
      </section>

      <div className="ds-action-bar aed-action-bar">
        <span className="aed-action-status" role="status" aria-live="polite">
          {stage === "uploading" ? "Enviando imagens..." : ""}
        </span>
        <button type="button" className="ds-btn ds-btn--secondary" onClick={onCancel} disabled={pending}>
          Cancelar
        </button>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={pending} aria-busy={pending}>
          {stage === "uploading" ? "Enviando..." : stage === "saving" ? "Salvando..." : "Salvar alterações"}
        </button>
      </div>
    </form>
  );
}
