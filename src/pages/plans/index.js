// /planos — hub of PDI / PE plans (gap-e1-3 §2.9 "Hub").
// Extra (web): ?studentId=<id> shows one patient's plans through PatientPlansTab.
import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { useSession } from "../../auth/SessionProvider";
import { patientPermissions } from "../../auth/permissions";
import { findStudentForPlans, listPlanSuggestions, listPlans } from "../../api/plans";
import { isRetryable } from "../../api/client";
import PlanListItem from "../../features/plans/PlanBits";
import PatientPlansTab from "../../features/plans/PatientPlansTab";
import { planRoutes } from "../../features/plans/planUtils";
import "./hub.css";

const TYPE_FILTERS = [
  { key: "", label: "Todos" },
  { key: "PDI", label: "PDI" },
  { key: "PE", label: "PE" },
];

function useGoBack() {
  const navigate = useNavigate();
  return () => {
    if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate("/planos");
  };
}

function PatientPlansView({ studentId }) {
  const { clinic } = useSession();
  const goBack = useGoBack();
  const [student, setStudent] = useState(undefined); // undefined loading, null missing
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    let cancelled = false;
    setStudent(undefined);
    setError(null);
    findStudentForPlans(studentId)
      .then((s) => {
        if (!cancelled) setStudent(s);
      })
      .catch((err) => {
        if (!cancelled) setError({ err });
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  useEffect(() => load(), [load]);

  const perms = student ? patientPermissions(student, clinic) : null;

  return (
    <main className="ds-container">
      <header className="ds-page-header">
        <div className="ds-page-header__text">
          <button type="button" className="ds-back-link" onClick={goBack}>
            <BackChevronIcon />
            <span>Voltar</span>
          </button>
          <h1 className="ds-page-header__title">Planos com IA</h1>
          {student && <p className="ds-page-header__subtitle">Planos de {student.name}</p>}
        </div>
      </header>
      {error ? (
        <ErrorState
          message="Não foi possível carregar os planos."
          onRetry={isRetryable(error.err) !== false ? load : undefined}
          retryLabel="Tentar de novo"
        />
      ) : student === undefined ? (
        <LoadingState message="Carregando planos..." />
      ) : student === null ? (
        <EmptyState
          title="Paciente não encontrado"
          actions={
            <Link className="ds-btn ds-btn--primary" to="/planos">
              Ver todos os planos
            </Link>
          }
        />
      ) : (
        <PatientPlansTab student={student} canEdit={perms.canCreateRecords} isOwner={perms.isOwner} />
      )}
    </main>
  );
}

function HubView() {
  const [params, setParams] = useSearchParams();
  const rawType = params.get("type");
  const type = rawType === "PDI" || rawType === "PE" ? rawType : "";
  const [plans, setPlans] = useState(null);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(0);

  const load = useCallback(() => {
    let cancelled = false;
    setPlans(null);
    setError(null);
    listPlans(type ? { type } : {})
      .then((list) => {
        if (!cancelled) setPlans(list);
      })
      .catch((err) => {
        if (!cancelled) setError({ err });
      });
    return () => {
      cancelled = true;
    };
  }, [type]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    let cancelled = false;
    listPlanSuggestions("PENDING")
      .then((list) => {
        if (!cancelled) setPending(list.length);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const setType = (key) => {
    const next = new URLSearchParams(params);
    if (key) next.set("type", key);
    else next.delete("type");
    setParams(next, { replace: true });
  };

  const active = (plans || []).filter((p) => p.status === "ACTIVE");
  const closed = (plans || []).filter((p) => p.status !== "ACTIVE");

  const renderSection = (id, title, list) => (
    <section className="ds-section plans-hub-section" aria-labelledby={id}>
      <h2 id={id} className="ds-section-title">
        {title}
      </h2>
      <ul className="plans-list">
        {list.map((p) => (
          <PlanListItem key={p.id} plan={p} />
        ))}
      </ul>
    </section>
  );

  return (
    <main className="ds-container">
      <header className="ds-page-header">
        <div className="ds-page-header__text">
          <h1 className="ds-page-header__title">Planos com IA</h1>
          <p className="ds-page-header__subtitle">PDI e planejamento educacional</p>
        </div>
        <div className="ds-page-header__actions">
          <Link className="ds-btn ds-btn--secondary" to={planRoutes.suggestions()}>
            Sugestões da IA
            {pending > 0 && (
              <span className="plans-hub-count" aria-label={`${pending} pendentes`}>
                {pending}
              </span>
            )}
          </Link>
        </div>
      </header>

      <section className="ds-card ds-card--tint plans-hub-hero" aria-labelledby="plans-hub-hero-title">
        <div className="plans-hub-hero__text">
          <h2 id="plans-hub-hero-title" className="plans-hub-hero__title">
            Planejamento conectado à evolução real
          </h2>
          <p className="plans-hub-hero__desc">
            Crie PDIs e planos de sessão a partir do histórico do paciente, com metas que acompanham
            a evolução.
          </p>
        </div>
        <Link className="ds-btn ds-btn--primary plans-hub-hero__cta" to={planRoutes.newPlan()}>
          Criar novo plano
        </Link>
      </section>

      <div className="ds-segmented plans-hub-filter" role="group" aria-label="Filtrar por tipo">
        {TYPE_FILTERS.map((f) => (
          <button
            key={f.label}
            type="button"
            className={`ds-segmented__item${type === f.key ? " is-active" : ""}`}
            aria-pressed={type === f.key}
            onClick={() => setType(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="plans-hub-body plans-hub-page" aria-live="polite">
        {error ? (
          <ErrorState
            message="Não foi possível carregar os planos."
            onRetry={isRetryable(error.err) !== false ? load : undefined}
            retryLabel="Tentar de novo"
          />
        ) : !plans ? (
          <LoadingState message="Carregando planos..." />
        ) : plans.length === 0 ? (
          <EmptyState
            title="Nenhum plano ainda"
            text={
              type
                ? `Não há planos do tipo ${type}.`
                : "Crie o primeiro PDI ou plano de sessão de um paciente."
            }
            actions={
              type ? (
                <button type="button" className="ds-btn ds-btn--secondary" onClick={() => setType("")}>
                  Ver todos
                </button>
              ) : (
                <Link className="ds-btn ds-btn--primary" to={planRoutes.newPlan()}>
                  Criar novo plano
                </Link>
              )
            }
          />
        ) : (
          <>
            {active.length > 0 && renderSection("plans-hub-active", "Em andamento", active)}
            {closed.length > 0 && renderSection("plans-hub-closed", "Encerrados", closed)}
          </>
        )}
      </div>
    </main>
  );
}

export default function PlansPage() {
  const [params] = useSearchParams();
  const studentId = params.get("studentId");
  return (
    <div className="ds-page plans-hub-root">
      <Navbar activePage="resources" />
      {studentId ? <PatientPlansView studentId={studentId} /> : <HubView />}
    </div>
  );
}
