import React from "react";
import { Link } from "react-router-dom";
import "./flow.css";
import { BackChevronIcon } from "../../components/ui/BackIcons";

/*
 * Shared header for the session setup wizard
 * (session -> sessionTitle -> sessionType -> sessionGroup/Notebook/Activities).
 * Purely presentational: the page decides where "Voltar" goes.
 *
 *   back: { href, state? } renders a router <Link> (never a page reload), { onClick } renders a <button>.
 *   step: 1..4 (Aluno, Nome, Tipo, Conteúdo)
 */
export const SESSION_FLOW_STEPS = ["Aluno", "Nome", "Tipo", "Conteúdo"];

export default function SessionFlowHeader({ step, title, subtitle, back, children }) {
  const total = SESSION_FLOW_STEPS.length;

  const backContent = (
    <>
      <BackChevronIcon />
      <span>Voltar</span>
    </>
  );

  return (
    <header className="sflow-header">
      <div className="sflow-header__top">
        {back && back.href ? (
          <Link to={back.href} state={back.state} className="ds-back-link">
            {backContent}
          </Link>
        ) : back ? (
          <button type="button" onClick={back.onClick} className="ds-back-link">
            {backContent}
          </button>
        ) : null}

        <div className="sflow-progress">
          <p className="sflow-progress__label">
            Etapa {step} de {total}
            <span className="sflow-progress__name"> · {SESSION_FLOW_STEPS[step - 1]}</span>
          </p>
          <ol className="sflow-progress__track" aria-label="Progresso da sessão">
            {SESSION_FLOW_STEPS.map((name, i) => {
              const n = i + 1;
              const state = n < step ? "is-done" : n === step ? "is-current" : "";
              return (
                <li
                  key={name}
                  className={`sflow-progress__seg ${state}`}
                  aria-current={n === step ? "step" : undefined}
                >
                  <span className="ds-sr-only">{name}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <div className="sflow-header__text">
        <h1 className="sflow-title">{title}</h1>
        {subtitle && <p className="sflow-subtitle">{subtitle}</p>}
      </div>

      {children && <div className="sflow-toolbar">{children}</div>}
    </header>
  );
}
