import React, { useCallback, useEffect, useMemo, useState } from "react";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import { useLocation, useNavigate } from "react-router-dom";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import avatarPlaceholder from "../../assets/images/icon_random.png";
import iconUpload from "../../assets/images/iconUpload.png";
import { getStudent, updateStudent } from "../../api/students";
import { getApiError } from "../../api/client";
import { messageFor } from "../../api/errors";
import { useSession } from "../../auth/SessionProvider";
import { patientPermissions } from "../../auth/permissions";
import GuardianFields from "../../features/patients/GuardianFields";
import TopicsField from "../../features/patients/TopicsField";
import {
  EMPTY_VALUES,
  GENDER_OPTIONS,
  buildStudentDiff,
  focusFirstError,
  hasGuardian,
  maskPhone,
  splitServerErrors,
  validateStudentForm,
  valuesFromStudent,
} from "../../features/patients/studentForm";

const PREFIX = "es";

function Shell({ children }) {
  return (
    <div className="ds-page es-page">
      <Navbar activePage="students" />
      <main className="ds-container ds-container--narrow es-main">{children}</main>
    </div>
  );
}

function EditStudentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const confirm = useConfirm();
  const { me } = useSession();

  const studentId = useMemo(() => {
    const fromState = location.state?.studentId || location.state?.id;
    if (fromState) return String(fromState);
    return new URLSearchParams(location.search).get("studentId") || "";
  }, [location.state, location.search]);

  const [student, setStudent] = useState(null);
  const [loadState, setLoadState] = useState("loading"); // loading | ready | notFound | forbidden | error
  const [reloadKey, setReloadKey] = useState(0);

  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!studentId) {
      setLoadState("notFound");
      return undefined;
    }
    let cancelled = false;
    setLoadState("loading");
    getStudent(studentId)
      .then((s) => {
        if (cancelled) return;
        setStudent(s);
        setValues(valuesFromStudent(s));
        setErrors({});
        setFormError("");
        setPhoto(null);
        setPhotoPreview("");
        setLoadState("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        const e = getApiError(err);
        if (e.status === 404 || e.code === "STUDENT_NOT_FOUND") setLoadState("notFound");
        else if (e.status === 403) setLoadState("forbidden");
        else setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, reloadKey]);

  useEffect(() => {
    if (!photoPreview) return undefined;
    return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  const diff = useMemo(
    () => (student ? buildStudentDiff(student, values, photo) : {}),
    [student, values, photo]
  );
  const hasChanges = Object.keys(diff).length > 0;

  const setField = useCallback((key, value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }, []);

  const handleChange = (e) => setField(e.target.name, e.target.value);

  const handleFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      setPhoto(file);
      setPhotoPreview(URL.createObjectURL(file));
    } else {
      setPhoto(null);
      setPhotoPreview("");
    }
  };

  const removeGuardian = async () => {
    const ok = await confirm({
      title: "Remover responsável?",
      message: "Remover o responsável deste paciente? Nome, telefone e parentesco serão apagados.",
      confirmLabel: "Remover",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!ok) return;
    setValues((prev) => ({
      ...prev,
      guardianName: "",
      guardianPhone: "",
      guardianRelationship: "",
    }));
    setErrors((prev) => ({
      ...prev,
      guardianName: undefined,
      guardianPhone: undefined,
      guardianRelationship: undefined,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving || !hasChanges) return;

    const found = validateStudentForm(values, student);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setFormError("");
      focusFirstError(PREFIX, found);
      return;
    }

    setIsSaving(true);
    setFormError("");
    try {
      await updateStudent(studentId, diff);
      toast.success("Alterações salvas");
      navigate(`/alunos/${studentId}`, { replace: true });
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
            STUDENT_NOT_FOUND: "Paciente não encontrado",
            default: "Não foi possível salvar o paciente",
          })
        );
      }
      setIsSaving(false);
    }
  };

  const goBackToList = () => navigate("/alunos");

  if (loadState === "loading") {
    return (
      <Shell>
        <LoadingState message="Carregando..." />
      </Shell>
    );
  }

  if (loadState === "notFound") {
    return (
      <Shell>
        <ErrorState
          title="Paciente não encontrado"
          message="Este paciente não existe mais ou foi removido."
          onRetry={goBackToList}
          retryLabel="Voltar para a lista"
        />
      </Shell>
    );
  }

  if (loadState === "forbidden") {
    return (
      <Shell>
        <ErrorState
          title="Sem acesso"
          message="Você não tem acesso a este paciente."
          onRetry={goBackToList}
          retryLabel="Voltar para a lista"
        />
      </Shell>
    );
  }

  if (loadState === "error") {
    return (
      <Shell>
        <ErrorState
          message="Não foi possível carregar o paciente."
          onRetry={() => setReloadKey((k) => k + 1)}
          secondaryAction={{ label: "Voltar", onClick: () => navigate(-1) }}
        />
      </Shell>
    );
  }

  const perms = patientPermissions(student, me?.clinic);
  if (!perms.canEditRecord) {
    return (
      <Shell>
        <EmptyState
          title="Só quem cadastrou o paciente pode editar o cadastro."
          actions={
            <button type="button" className="ds-btn ds-btn--primary" onClick={() => navigate(-1)}>
              Voltar
            </button>
          }
        />
      </Shell>
    );
  }

  const err = (key) => errors[key];
  const invalid = (key) => (err(key) ? "true" : undefined);
  const describedBy = (key) => (err(key) ? `${PREFIX}-${key}-error` : undefined);
  const errorText = (key) =>
    err(key) ? (
      <p id={`${PREFIX}-${key}-error`} className="ds-field__error">
        {err(key)}
      </p>
    ) : null;

  const section = (n, title, id) => (
    <div className="es-section__head">
      <span className="es-step" aria-hidden="true">{n}</span>
      <h2 className="es-section__title" id={id}>{title}</h2>
    </div>
  );

  const genderIsExtra = values.gender && !GENDER_OPTIONS.some((o) => o.value === values.gender);
  const photoSrc = photoPreview || student.photoUrl || avatarPlaceholder;

  return (
    <Shell>
      <header className="ds-page-header es-header">
        <button type="button" className="ds-back-btn" aria-label="Voltar" onClick={() => navigate(-1)}>
          <BackArrowIcon />
        </button>
        <div className="ds-page-header__text">
          <h1 className="ds-page-header__title">Editar Perfil do Aluno</h1>
          <p className="ds-page-header__subtitle">Atualize as informações cadastradas.</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="es-form" noValidate>
        {perms.isArchived && (
          <p className="es-note" role="status">Paciente arquivado</p>
        )}
        {formError && (
          <p className="es-banner" role="alert">{formError}</p>
        )}

        <section className="es-photo" aria-label="Foto do aluno">
          <div className="es-photo__avatar-wrap">
            <img
              src={photoSrc}
              alt="Foto de perfil"
              className="es-photo__avatar"
              onError={(ev) => { ev.currentTarget.src = avatarPlaceholder; }}
            />
            <input
              id="es-photo"
              className="ds-sr-only es-photo__input"
              type="file"
              onChange={handleFileChange}
              accept="image/png, image/jpeg"
            />
            <label htmlFor="es-photo" className="es-photo__badge" title="Alterar foto">
              <img src={iconUpload} alt="" />
              <span className="ds-sr-only">Alterar foto</span>
            </label>
          </div>
          <p className="es-photo__hint">Clique no ícone para alterar a foto</p>
        </section>

        <div className="es-card">
          <section className="es-section" aria-labelledby="es-sec-1">
            {section(1, "Informações Pessoais", "es-sec-1")}
            <div className="es-grid">
              <div className="ds-field">
                <label className="ds-label" htmlFor="es-name">Nome Completo *</label>
                <input
                  className="ds-input"
                  type="text"
                  id="es-name"
                  name="name"
                  value={values.name}
                  onChange={handleChange}
                  aria-invalid={invalid("name")}
                  aria-describedby={describedBy("name")}
                />
                {errorText("name")}
              </div>
              <div className="ds-field">
                <label className="ds-label" htmlFor="es-age">Idade *</label>
                <input
                  className="ds-input"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="50"
                  id="es-age"
                  name="age"
                  value={values.age}
                  onChange={handleChange}
                  aria-invalid={invalid("age")}
                  aria-describedby={describedBy("age")}
                />
                {errorText("age")}
              </div>
              <div className="ds-field es-span-full">
                <label className="ds-label" htmlFor="es-gender">Gênero *</label>
                <select
                  className="ds-select"
                  id="es-gender"
                  name="gender"
                  value={values.gender}
                  onChange={handleChange}
                  aria-invalid={invalid("gender")}
                  aria-describedby={describedBy("gender")}
                >
                  {!values.gender && <option value="">Selecione</option>}
                  {GENDER_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                  {genderIsExtra && (
                    <option value={values.gender} disabled>{values.gender}</option>
                  )}
                </select>
                {errorText("gender")}
              </div>
            </div>
          </section>

          <section className="es-section" aria-labelledby="es-sec-2">
            {section(2, "Endereço", "es-sec-2")}
            <div className="es-grid">
              <div className="ds-field">
                <label className="ds-label" htmlFor="es-zipcode">CEP *</label>
                <input
                  className="ds-input"
                  type="text"
                  inputMode="numeric"
                  id="es-zipcode"
                  name="zipcode"
                  value={values.zipcode}
                  onChange={handleChange}
                  autoComplete="postal-code"
                  aria-invalid={invalid("zipcode")}
                  aria-describedby={describedBy("zipcode")}
                />
                {errorText("zipcode")}
              </div>
              <div className="es-street-row es-span-full">
                <div className="ds-field es-street">
                  <label className="ds-label" htmlFor="es-road">Rua *</label>
                  <input
                    className="ds-input"
                    type="text"
                    id="es-road"
                    name="road"
                    value={values.road}
                    onChange={handleChange}
                    aria-invalid={invalid("road")}
                    aria-describedby={describedBy("road")}
                  />
                  {errorText("road")}
                </div>
                <div className="ds-field es-number">
                  <label className="ds-label" htmlFor="es-housenumber">Número *</label>
                  <input
                    className="ds-input"
                    type="text"
                    id="es-housenumber"
                    name="housenumber"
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

          <section className="es-section" aria-labelledby="es-sec-3">
            {section(3, "Objetivo do Acompanhamento", "es-sec-3")}
            <TopicsField
              idPrefix={PREFIX}
              value={values.topics}
              knownTopics={student.learningTopics || []}
              onChange={(topics) => {
                setField("topics", topics);
                setErrors((p) => ({ ...p, learningTopics: undefined }));
              }}
              error={err("learningTopics")}
            />
          </section>

          <section className="es-section" aria-labelledby="es-sec-4">
            {section(4, "Contato", "es-sec-4")}
            <div className="es-grid">
              <div className="ds-field">
                <label className="ds-label" htmlFor="es-phonenumber">Telefone de contato *</label>
                <input
                  className="ds-input"
                  type="text"
                  inputMode="tel"
                  id="es-phonenumber"
                  name="phonenumber"
                  value={values.phonenumber}
                  onChange={(ev) => setField("phonenumber", maskPhone(ev.target.value))}
                  placeholder="(99) 99999-9999"
                  autoComplete="tel"
                  aria-invalid={invalid("phonenumber")}
                  aria-describedby={describedBy("phonenumber")}
                />
                {errorText("phonenumber")}
              </div>
            </div>
          </section>

          <section className="es-section" aria-labelledby="es-sec-5">
            {section(5, "Responsável (opcional)", "es-sec-5")}
            <GuardianFields
              idPrefix={PREFIX}
              values={values}
              errors={errors}
              onChange={setField}
              showTitle={false}
            >
              {hasGuardian(student) && hasGuardian(values) && (
                <div className="es-guardian-remove">
                  <button
                    type="button"
                    className="ds-btn ds-btn--danger-soft"
                    onClick={removeGuardian}
                  >
                    Remover responsável
                  </button>
                </div>
              )}
            </GuardianFields>
          </section>
        </div>

        <div className="ds-action-bar es-actions">
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={() => navigate(-1)}>
            Cancelar
          </button>
          <button
            type="submit"
            className="ds-btn ds-btn--primary ds-btn--lg"
            disabled={isSaving || !hasChanges}
          >
            {isSaving ? "Salvando..." : "Salvar alterações"}
          </button>
        </div>
      </form>
    </Shell>
  );
}

export default EditStudentPage;
