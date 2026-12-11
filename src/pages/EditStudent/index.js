import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import { useLocation, useNavigate } from "react-router-dom";
import iconBack from "../../assets/images/seta_icon_esquerda.png";
import avatarPlaceholder from "../../assets/images/icon_random.png";
import iconUpload from "../../assets/images/iconUpload.png";

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

function EditStudentPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const studentId = useMemo(
    () => location.state?.studentId || location.state?.id,
    [location.state]
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [studentPhotoUrl, setStudentPhotoUrl] = useState("");
  const [profileFile, setProfileFile] = useState(null);

  const [formData, setFormData] = useState({
    nome: "",
    idade: "",
    genero: "male",
    cep: "",
    rua: "",
    numero: "",
    contato: "",
    objetivo: "",
  });

  useEffect(() => {
    if (!studentId) {
      setIsLoading(false);
      alert("Erro: ID do aluno não fornecido.");
      navigate("/alunos");
      return;
    }

    const fetchStudent = async () => {
      setIsLoading(true);
      try {
        const token = localStorage.getItem("authToken");
        const config = { headers: { Authorization: `Bearer ${token}` } };

        const res = await axios.get(`${API_BASE_URL}/student/`, config);
        const list = Array.isArray(res.data) ? res.data : res.data.students || [];
        const student = list.find((s) => String(s.id) === String(studentId));

        if (!student) {
          alert("Aluno não encontrado.");
          navigate("/alunos");
          return;
        }

        setStudentPhotoUrl(student.photoUrl || "");

        setFormData({
          nome: student.name || "",
          idade: student.age ? String(student.age) : "",
          genero: student.gender || "male",
          cep: student.zipcode || "",
          rua: student.road || "",
          numero: student.housenumber || "",
          contato: student.phonenumber || "",
          objetivo:
            Array.isArray(student.learningTopics) && student.learningTopics.length > 0
              ? student.learningTopics[0]
              : "",
        });
      } catch (error) {
        if (error.response?.status === 401) {
          alert("Sua sessão expirou. Faça login novamente.");
          navigate("/");
          return;
        }
        alert("Erro ao carregar dados do aluno.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchStudent();
  }, [studentId, navigate]);

  const handleChange = (e) => {
    const { id, value } = e.target;
    setFormData((prev) => ({ ...prev, [id]: value }));
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setProfileFile(file);
      setStudentPhotoUrl(URL.createObjectURL(file));
    } else {
      setProfileFile(null);
    }
  };

  const buildUpdatePayload = () => {
    const payload = {};
    const nome = (formData.nome || "").trim();
    const idadeNum = formData.idade !== "" ? Number(formData.idade) : NaN;
    const genero = formData.genero;
    const cep = (formData.cep || "").trim();
    const rua = (formData.rua || "").trim();
    const numero = (formData.numero || "").trim();
    const contato = (formData.contato || "").trim();
    const objetivo = (formData.objetivo || "").trim();

    if (nome) payload.name = nome;
    if (!Number.isNaN(idadeNum)) payload.age = idadeNum;
    if (genero) payload.gender = genero;
    if (cep) payload.zipcode = cep;
    if (rua) payload.road = rua;
    if (numero) payload.housenumber = numero;
    if (contato) payload.phonenumber = contato;
    if (objetivo) payload.learningTopics = [objetivo];

    return payload;
  };

  const validateBeforeSubmit = () => {
    const nome = (formData.nome || "").trim();
    if (!nome) return "Nome é obrigatório.";

    const idadeNum = Number(formData.idade);
    if (!Number.isFinite(idadeNum) || idadeNum < 1) return "Idade inválida.";

    const objetivo = (formData.objetivo || "").trim();
    if (!objetivo) return "Objetivo é obrigatório.";

    return null;
  };

  const uploadStudentPhoto = async ({ token }) => {
    if (!profileFile) return null;
    const form = new FormData();
    form.append("photo", profileFile);

    const tryUrls = [
      `${API_BASE_URL}/student/update-profile-picture/${studentId}`,
      `${API_BASE_URL}/student/update-profile-picture`,
      `${API_BASE_URL}/student/update/${studentId}`,
    ];

    let lastErr = null;
    for (const url of tryUrls) {
      try {
        const res = await axios.put(url, form, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = res.data || {};
        const photo = data.photoUrl || data._photoUrl || data.photo || data.url || null;
        if (photo) return photo;
        if (data.student?.photoUrl) return data.student.photoUrl;
        return "__UPLOADED_BUT_NO_URL__";
      } catch (err) {
        lastErr = err;
        const status = err?.response?.status;
        if (status === 404 || status === 405) continue;
      }
    }
    throw lastErr;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateBeforeSubmit();
    if (validationError) {
      alert(validationError);
      return;
    }

    const payload = buildUpdatePayload();
    if (Object.keys(payload).length === 0 && !profileFile) {
      alert("Nada para atualizar.");
      return;
    }

    setIsSaving(true);
    try {
      const token = localStorage.getItem("authToken");
      if (!token) {
        alert("Sessão inválida. Faça login novamente.");
        navigate("/");
        return;
      }

      let uploadedPhotoUrl = null;
      if (profileFile) {
        uploadedPhotoUrl = await uploadStudentPhoto({ token });
        if (uploadedPhotoUrl && uploadedPhotoUrl !== "__UPLOADED_BUT_NO_URL__") {
          setStudentPhotoUrl(`${uploadedPhotoUrl}?t=${Date.now()}`);
        }
      }

      if (Object.keys(payload).length > 0) {
        const res = await axios.put(
          `${API_BASE_URL}/student/update/${studentId}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const updated = res.data || {};
        const newPhoto = updated.photoUrl || updated._photoUrl || updated.student?.photoUrl;
        if (newPhoto) setStudentPhotoUrl(`${newPhoto}?t=${Date.now()}`);
      }

      alert("✅ Aluno atualizado com sucesso!");
      navigate("/alunos", { state: { studentUpdated: Date.now() } });
    } catch (error) {
      if (error.response?.status === 401) {
        alert("Sua sessão expirou. Faça login novamente.");
        navigate("/");
        return;
      }
      alert(`❌ Falha ao atualizar: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="ds-page es-page">
        <Navbar activePage="students" />
        <main className="ds-container ds-container--narrow es-main">
          <p className="es-loading">Carregando...</p>
        </main>
      </div>
    );
  }

  const section = (n, title, id) => (
    <div className="es-section__head">
      <span className="es-step" aria-hidden="true">{n}</span>
      <h2 className="es-section__title" id={id}>{title}</h2>
    </div>
  );

  return (
    <div className="ds-page es-page">
      <Navbar activePage="students" />
      <main className="ds-container ds-container--narrow es-main">
        <header className="ds-page-header es-header">
          <button type="button" className="es-back" aria-label="Voltar" onClick={() => navigate(-1)}>
            <img src={iconBack} alt="" className="es-back__icon" />
          </button>
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Editar Perfil do Aluno</h1>
            <p className="ds-page-header__subtitle">Atualize as informações cadastradas.</p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="es-form">
          <section className="es-photo" aria-label="Foto do aluno">
            <div className="es-photo__avatar-wrap">
              <img
                src={studentPhotoUrl || avatarPlaceholder}
                alt="Foto de perfil"
                className="es-photo__avatar"
                onError={(e) => { e.currentTarget.src = avatarPlaceholder; }}
              />
              <input
                id="file-upload"
                className="ds-sr-only es-photo__input"
                type="file"
                onChange={handleFileChange}
                accept="image/png, image/jpeg"
              />
              <label htmlFor="file-upload" className="es-photo__badge" title="Alterar foto">
                <img src={iconUpload} alt="" />
              </label>
            </div>
            <p className="es-photo__hint">Clique no ícone para alterar a foto</p>
          </section>

          <div className="es-card">
            <section className="es-section" aria-labelledby="es-sec-1">
              {section(1, "Informações Pessoais", "es-sec-1")}
              <div className="es-grid">
                <div className="ds-field">
                  <label className="ds-label" htmlFor="nome">Nome Completo</label>
                  <input className="ds-input" type="text" id="nome" value={formData.nome} onChange={handleChange} required />
                </div>
                <div className="ds-field">
                  <label className="ds-label" htmlFor="idade">Idade</label>
                  <input className="ds-input" type="number" id="idade" value={formData.idade} onChange={handleChange} required />
                </div>
                <div className="ds-field es-span-full">
                  <label className="ds-label" htmlFor="genero">Gênero</label>
                  <select className="ds-select" id="genero" value={formData.genero} onChange={handleChange} required>
                    <option value="male">Masculino</option>
                    <option value="female">Feminino</option>
                    <option value="other">Outro</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="es-section" aria-labelledby="es-sec-2">
              {section(2, "Endereço", "es-sec-2")}
              <div className="es-grid">
                <div className="ds-field">
                  <label className="ds-label" htmlFor="cep">CEP</label>
                  <input className="ds-input" type="text" id="cep" value={formData.cep} onChange={handleChange} required />
                </div>
                <div className="es-street-row es-span-full">
                  <div className="ds-field es-street">
                    <label className="ds-label" htmlFor="rua">Rua</label>
                    <input className="ds-input" type="text" id="rua" value={formData.rua} onChange={handleChange} required />
                  </div>
                  <div className="ds-field es-number">
                    <label className="ds-label" htmlFor="numero">Número</label>
                    <input className="ds-input" type="text" id="numero" value={formData.numero} onChange={handleChange} required />
                  </div>
                </div>
              </div>
            </section>

            <section className="es-section" aria-labelledby="es-sec-3">
              {section(3, "Objetivo do Acompanhamento", "es-sec-3")}
              <div className="ds-field">
                <label className="ds-label" htmlFor="objetivo">Descrição dos Objetivos</label>
                <textarea className="ds-textarea" id="objetivo" value={formData.objetivo} onChange={handleChange} required placeholder="Preencha os objetivos do acompanhamento..." />
              </div>
            </section>

            <section className="es-section" aria-labelledby="es-sec-4">
              {section(4, "Contato", "es-sec-4")}
              <div className="es-grid">
                <div className="ds-field">
                  <label className="ds-label" htmlFor="contato">Contato do Responsável</label>
                  <input
                    className="ds-input"
                    type="text"
                    id="contato"
                    value={formData.contato}
                    onChange={handleChange}
                    placeholder="(99) 9 9999-9999"
                    required
                  />
                </div>
              </div>
            </section>
          </div>

          <div className="ds-action-bar es-actions">
            <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={() => navigate(-1)}>
              Cancelar
            </button>
            <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg" disabled={isSaving}>
              {isSaving ? "Salvando..." : "Salvar Alterações"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

export default EditStudentPage;
