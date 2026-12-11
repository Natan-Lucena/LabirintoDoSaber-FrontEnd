import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Avatar from "../../components/ui/Avatar";
import Modal from "../../components/ui/Modal";
import StatusBadge from "../../components/ui/StatusBadge";
import { useToast } from "../../components/ui/Toast";
import { statusOrTopic } from "../../features/patients/overview";
import {
  NO_PHONE_MESSAGE,
  OPEN_FAILED_MESSAGE,
  buildWhatsAppUrl,
  contactMessage,
  openWhatsApp,
  whatsappNumber,
} from "../../lib/whatsapp";
import { formatDate, formatDateTime } from "../../lib/dates";
import { firstName } from "../../lib/format";

const enc = encodeURIComponent;

function mapGender(gender) {
  if (!gender) return null;
  const g = String(gender).toLowerCase();
  if (g === "male" || g === "m") return "Masculino";
  if (g === "female" || g === "f") return "Feminino";
  return gender;
}

const WhatsAppIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M3 21l1.65-4.9A8.5 8.5 0 1 1 8 19.4L3 21z" />
    <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-.8.8c-.9-.4-1.6-1.1-2-2l.8-.8-1-2L9 9.5z" />
  </svg>
);

const MoreIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
    <circle cx="5" cy="12" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="19" cy="12" r="1.8" />
  </svg>
);

const EditIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
  </svg>
);

function useIsPhone() {
  const query = "(max-width: 768px)";
  const [phone, setPhone] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setPhone(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return phone;
}

function MoreActions({ items }) {
  const [open, setOpen] = useState(false);
  const phone = useIsPhone();
  const btnRef = useRef(null);
  const wrapRef = useRef(null);
  const close = useCallback((returnFocus = true) => {
    setOpen(false);
    if (returnFocus && btnRef.current) btnRef.current.focus();
  }, []);

  useEffect(() => {
    if (!open || phone) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open, phone, close]);

  const list = (
    <ul className="ad-menu__list" role="menu" aria-label="Mais ações">
      {items.map((item) => (
        <li key={item.label} role="none">
          <button
            type="button"
            role="menuitem"
            className="ad-menu__item"
            onClick={() => {
              setOpen(false);
              item.onSelect();
            }}
          >
            {item.label}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="ad-menu" ref={wrapRef}>
      <button
        ref={btnRef}
        type="button"
        className="ds-btn ds-btn--secondary ad-menu__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreIcon />
        Mais ações
      </button>
      {open && !phone && <div className="ad-menu__popover">{list}</div>}
      {phone && (
        <Modal open={open} onClose={() => close()} title="Mais ações" size="sm">
          {list}
        </Modal>
      )}
    </div>
  );
}

export default function ProfileCard({ student, me, overview, perms, studentId }) {
  const navigate = useNavigate();
  const toast = useToast();
  const id = student.id || studentId;

  const { isOwner, isShared, isArchived, canCreateRecords } = perms;
  const genderLabel = mapGender(student.gender);
  const guardianLine = student.guardianName
    ? `Responsável: ${student.guardianName}${student.guardianRelationship ? ` (${student.guardianRelationship})` : ""}`
    : "";
  const number = whatsappNumber(student);
  const status = isArchived ? "Arquivado" : statusOrTopic(overview, student);
  const metaParts = [`${student.age} anos`, status, genderLabel].filter(Boolean);

  const { road, housenumber, learningTopics, dateOfBirth, birthDate } = student;
  const address = [road, housenumber].filter(Boolean).join(", ");
  const topicsText = Array.isArray(learningTopics)
    ? learningTopics.join(", ") || "Sem objetivo definido"
    : learningTopics || "Sem objetivo definido";
  const bd = dateOfBirth || birthDate;
  const responsible = isShared ? student.ownerName || "—" : me?.name || "Profissional responsável";
  const next = overview && overview.nextAppointment && overview.nextAppointment.scheduledAt;

  const contact = () => {
    const url = buildWhatsAppUrl(
      number,
      contactMessage({
        guardianName: student.guardianName,
        educatorName: me?.name,
        studentName: student.name,
      })
    );
    if (!openWhatsApp(url)) toast.error(OPEN_FAILED_MESSAGE);
  };

  const menu = [];
  if (canCreateRecords) {
    menu.push({ label: "Agendar atendimento", onSelect: () => navigate("/agenda", { state: { openNew: true, studentId: id } }) });
  }
  menu.push({ label: `Atividades para ${firstName(student.name)}`, onSelect: () => navigate(`/activitiesMain?studentId=${enc(id)}`) });
  if (canCreateRecords) {
    menu.push({ label: "Nova avaliação", onSelect: () => navigate(`/avaliacoes?studentId=${enc(id)}`) });
  }
  menu.push(
    { label: "Novo relatório", onSelect: () => navigate(`/relatorios/novo?studentId=${enc(id)}`) },
    { label: "Gerar Relatório (PDF)", onSelect: () => navigate("/MainReport", { state: { preSelectedStudentId: studentId } }) },
    { label: "Prontuário", onSelect: () => navigate(`/alunos/${enc(id)}/prontuario`) },
    { label: "Síntese da anamnese", onSelect: () => navigate(`/alunos/${enc(id)}/anamnese/sintese`) },
    { label: "Histórico de relatórios", onSelect: () => navigate(`/relatorios/historico?studentId=${enc(id)}`) }
  );

  return (
    <section className="ds-card ad-profile" aria-label="Perfil do paciente">
      <div className="ad-profile__top">
        <div className="ad-profile__identity">
          <Avatar src={student.photoUrl} name={student.name} size={80} className="ad-avatar" />
          <div className="ad-profile__main">
            <h2 className="ad-profile__name">{student.name}</h2>
            <p className="ad-profile__meta">{metaParts.join(" · ")}</p>
            {isShared && (
              <StatusBadge tone="info" className="ad-profile__badge">
                Compartilhado por {student.ownerName || "colega"}
              </StatusBadge>
            )}
            {guardianLine && <p className="ad-profile__guardian">{guardianLine}</p>}
          </div>
        </div>

        <div className="ad-profile__actions">
          {canCreateRecords && (
            <button
              type="button"
              className="ds-btn ds-btn--primary ad-profile__primary"
              onClick={() => navigate("/Session", { state: { studentId, student } })}
            >
              Iniciar sessão
            </button>
          )}
          <button
            type="button"
            className="ds-btn ds-btn--secondary ad-profile__contact"
            aria-label="Contatar responsável"
            onClick={contact}
            disabled={!number}
          >
            <WhatsAppIcon />
            Contatar responsável
          </button>
          {isOwner && (
            <button
              type="button"
              className="ds-btn ds-btn--secondary"
              onClick={() => navigate("/EditStudent", { state: { studentId } })}
            >
              <EditIcon />
              Editar Perfil
            </button>
          )}
          <MoreActions items={menu} />
        </div>
        {!number && <p className="ad-profile__hint">{NO_PHONE_MESSAGE}</p>}
      </div>

      <div className="ad-details">
        {bd && (
          <div className="ad-detail">
            <span className="ad-detail__label">Data de Nascimento</span>
            <span className="ad-detail__value">{formatDate(bd)}</span>
          </div>
        )}
        <div className="ad-detail">
          <span className="ad-detail__label">Profissional Responsável</span>
          <span className="ad-detail__value">{responsible}</span>
        </div>
        {next && (
          <div className="ad-detail">
            <span className="ad-detail__label">Próximo atendimento</span>
            <span className="ad-detail__value">{formatDateTime(next)}</span>
          </div>
        )}
        {address && (
          <div className="ad-detail ad-detail--full">
            <span className="ad-detail__label">Endereço</span>
            <span className="ad-detail__value">{address}</span>
          </div>
        )}
        <div className="ad-detail ad-detail--full">
          <span className="ad-detail__label">Objetivo de Acompanhamento</span>
          <span className="ad-detail__value">{topicsText}</span>
        </div>
      </div>
    </section>
  );
}
