import React, { useEffect, useRef, useState } from "react";
import "./style.css";
import Modal from "../Modal";
import { useToast } from "../Toast";
import avatarPlaceholder from "../../../assets/images/icon_random.png";
import iconUpload from "../../../assets/images/iconUpload.png";
import { createStudent } from "../../../api/students";
import { getApiError } from "../../../api/client";
import { messageFor } from "../../../api/errors";
import GuardianFields from "../../../features/patients/GuardianFields";
import TopicsField from "../../../features/patients/TopicsField";
import {
  EMPTY_VALUES,
  GENDER_OPTIONS,
  buildCreateInput,
  focusFirstError,
  maskPhone,
  splitServerErrors,
  validateStudentForm,
} from "../../../features/patients/studentForm";

const NO_FILE = "Nenhum arquivo foi selecionado";
const PREFIX = "csm";

function CreateStudentModal({ isOpen, onClose, onSaveSuccess }) {
  const toast = useToast();
  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const fileRef = useRef(null);

  // Fresh form every time the modal opens.
  useEffect(() => {
    if (!isOpen) return;
    setValues(EMPTY_VALUES);
    setErrors({});
    setFormError("");
    setPhoto(null);
    setPreviewUrl("");
    setIsSaving(false);
  }, [isOpen]);

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const setField = (key, value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const handleChange = (e) => setField(e.target.name, e.target.value);

  const handleFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      setPhoto(file);
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPhoto(null);
      setPreviewUrl("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    const found = validateStudentForm(values);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setFormError("");
      focusFirstError(PREFIX, found);
      return;
    }

    setIsSaving(true);
    setFormError("");
    try {
      const created = await createStudent(buildCreateInput(values, photo));
      toast.success("Aluno cadastrado");
      if (onSaveSuccess) onSaveSuccess(created);
      onClose();
    } catch (err) {
      const { fieldErrors } = getApiError(err);
      const { known, hasUnknown } = splitServerErrors(fieldErrors);
      if (Object.keys(known).length > 0) {
        setErrors(known);
        focusFirstError(PREFIX, known);
        if (hasUnknown) setFormError("Verifique os dados informados e tente novamente.");
      } else {
        setFormError(
          messageFor(err, {
            STUDENT_NOT_ASSIGNED_TO_CURRENT_EDUCATOR: "Este paciente não está sob os seus cuidados.",
            default: "Não foi possível salvar o paciente",
          })
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const err = (key) => errors[key];
  const invalid = (key) => (err(key) ? "true" : undefined);
  const describedBy = (key) => (err(key) ? `${PREFIX}-${key}-error` : undefined);
  const errorText = (key) =>
    err(key) ? (
      <p id={`${PREFIX}-${key}-error`} className="ds-field__error">
        {err(key)}
      </p>
    ) : null;

  const footer = (
    <>
      <button type="button" className="ds-btn ds-btn--secondary" onClick={onClose} disabled={isSaving}>
        Cancelar
      </button>
      <button
        type="submit"
        form="csm-form"
        className="ds-btn ds-btn--primary csm-save"
        disabled={isSaving}
      >
        {isSaving ? "Salvando..." : "Salvar perfil"}
      </button>
    </>
  );

  return (
    <Modal
      open={isOpen}
      onClose={isSaving ? undefined : onClose}
      dismissible={!isSaving}
      title="Cadastrar aluno"
      size="lg"
      footer={footer}
    >
      <form id="csm-form" className="csm-form" noValidate onSubmit={handleSubmit}>
        {/* Implicit submit target for scripts / Enter; the visible one lives in the footer. */}
        <button type="submit" className="ds-sr-only" tabIndex={-1} aria-hidden="true" disabled={isSaving} />

        {formError && (
          <p className="csm-banner" role="alert">
            {formError}
          </p>
        )}

        <div className="csm-photo">
          <img
            src={previewUrl || avatarPlaceholder}
            alt="Foto de perfil"
            className="csm-photo__avatar"
          />
          <div className="csm-photo__text">
            <input
              ref={fileRef}
              id="csm-photo"
              className="ds-sr-only"
              type="file"
              accept="image/png, image/jpeg"
              onChange={handleFileChange}
            />
            <label htmlFor="csm-photo" className="csm-photo__btn">
              <img src={iconUpload} alt="" className="csm-photo__btn-icon" />
              Adicionar foto
            </label>
            <span className="csm-photo__name">{photo ? photo.name : NO_FILE}</span>
            <p className="csm-photo__hint">Opcional - Pode ser adicionada depois</p>
          </div>
        </div>

        <section className="csm-section" aria-labelledby="csm-sec-1">
          <h3 className="csm-section__title" id="csm-sec-1">
            <span className="csm-step" aria-hidden="true">1</span>
            Dados Obrigatórios
          </h3>
          <div className="csm-grid">
            <div className="ds-field csm-span-2">
              <label className="ds-label" htmlFor="csm-name">Nome Completo *</label>
              <input
                id="csm-name"
                name="name"
                className="ds-input"
                type="text"
                value={values.name}
                onChange={handleChange}
                placeholder="Digite o nome completo do aluno"
                autoComplete="off"
                aria-invalid={invalid("name")}
                aria-describedby={describedBy("name")}
              />
              {errorText("name")}
            </div>

            <div className="ds-field">
              <label className="ds-label" htmlFor="csm-age">Idade *</label>
              <input
                id="csm-age"
                name="age"
                className="ds-input"
                type="number"
                inputMode="numeric"
                min="1"
                max="50"
                value={values.age}
                onChange={handleChange}
                placeholder="Ex: 7"
                aria-invalid={invalid("age")}
                aria-describedby={describedBy("age")}
              />
              {errorText("age")}
            </div>

            <div className="ds-field">
              <label className="ds-label" htmlFor="csm-gender">Gênero *</label>
              <select
                id="csm-gender"
                name="gender"
                className="ds-select"
                value={values.gender}
                onChange={handleChange}
                aria-invalid={invalid("gender")}
                aria-describedby={describedBy("gender")}
              >
                <option value="">Selecione</option>
                {GENDER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              {errorText("gender")}
            </div>
          </div>
        </section>

        <section className="csm-section" aria-labelledby="csm-sec-2">
          <h3 className="csm-section__title" id="csm-sec-2">Endereço e contato</h3>
          <div className="csm-grid">
            <div className="ds-field">
              <label className="ds-label" htmlFor="csm-zipcode">CEP *</label>
              <input
                id="csm-zipcode"
                name="zipcode"
                className="ds-input"
                type="text"
                inputMode="numeric"
                value={values.zipcode}
                onChange={handleChange}
                autoComplete="postal-code"
                aria-invalid={invalid("zipcode")}
                aria-describedby={describedBy("zipcode")}
              />
              {errorText("zipcode")}
            </div>

            <div className="ds-field">
              <label className="ds-label" htmlFor="csm-phonenumber">Telefone de contato *</label>
              <input
                id="csm-phonenumber"
                name="phonenumber"
                className="ds-input"
                type="text"
                inputMode="tel"
                value={values.phonenumber}
                onChange={(e) => setField("phonenumber", maskPhone(e.target.value))}
                placeholder="(99) 99999-9999"
                autoComplete="tel"
                aria-invalid={invalid("phonenumber")}
                aria-describedby={describedBy("phonenumber")}
              />
              {errorText("phonenumber")}
            </div>

            <div className="csm-street csm-span-2">
              <div className="ds-field">
                <label className="ds-label" htmlFor="csm-road">Rua *</label>
                <input
                  id="csm-road"
                  name="road"
                  className="ds-input"
                  type="text"
                  value={values.road}
                  onChange={handleChange}
                  autoComplete="street-address"
                  aria-invalid={invalid("road")}
                  aria-describedby={describedBy("road")}
                />
                {errorText("road")}
              </div>
              <div className="ds-field">
                <label className="ds-label" htmlFor="csm-housenumber">Número *</label>
                <input
                  id="csm-housenumber"
                  name="housenumber"
                  className="ds-input"
                  type="text"
                  value={values.housenumber}
                  onChange={handleChange}
                  aria-invalid={invalid("housenumber")}
                  aria-describedby={describedBy("housenumber")}
                />
                {errorText("housenumber")}
              </div>
            </div>
          </div>
        </section>

        <section className="csm-section" aria-label="Objetivos do acompanhamento">
          <TopicsField
            idPrefix={PREFIX}
            value={values.topics}
            onChange={(topics) => {
              setField("topics", topics);
              setErrors((p) => ({ ...p, learningTopics: undefined }));
            }}
            error={err("learningTopics")}
          />
        </section>

        <section className="csm-section">
          <GuardianFields
            idPrefix={PREFIX}
            values={values}
            errors={errors}
            onChange={setField}
          />
        </section>
      </form>
    </Modal>
  );
}

export default CreateStudentModal;
