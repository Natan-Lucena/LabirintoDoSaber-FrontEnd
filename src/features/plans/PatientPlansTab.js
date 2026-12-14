// Seam: rendered by the patient detail page as a tab panel.
// Props: { student, canEdit, isOwner }. Works inside any container.
import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listPlans } from "../../api/plans";
import { getApiError, isRetryable } from "../../api/client";
import { LoadingState, ErrorState } from "../../components/ui/StateBlocks";
import { formatDate } from "../../lib/dates";
import { PlanListItem, PlanProgress, PlanTypeBadge } from "./PlanBits";
import { formatValidity, planRoutes } from "./planUtils";
import "./patientTab.css";

// eslint-disable-next-line no-unused-vars
export default function PatientPlansTab({ student, canEdit, isOwner }) {
  const studentId = student && student.id;
  const [plans, setPlans] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    if (!studentId) return () => {};
    let cancelled = false;
    setPlans(null);
    setError(null);
    listPlans({ studentId })
      .then((list) => {
        if (!cancelled) setPlans(list);
      })
      .catch((err) => {
        if (!cancelled) setError(getApiError(err) && { err, status: getApiError(err).status });
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  useEffect(() => load(), [load]);

  if (!student) return null;

  const archived = student.status === "ARCHIVED";

  if (error) {
    const forbidden = error.status === 403;
    return (
      <div className="plans-tab">
        <ErrorState
          message={
            forbidden
              ? "Você não tem mais acesso aos planos deste paciente."
              : "Não foi possível carregar os planos."
          }
          onRetry={!forbidden && isRetryable(error.err) !== false ? load : undefined}
          retryLabel="Tentar de novo"
        />
      </div>
    );
  }

  if (!plans) {
    return (
      <div className="plans-tab">
        <LoadingState message="Carregando planos..." />
      </div>
    );
  }

  const activePdi = plans.find((p) => p.type === "PDI" && p.status === "ACTIVE");

  return (
    <div className="plans-tab">
      {archived && (
        <p className="plans-tab__note">
          Paciente arquivado: os planos continuam disponíveis para consulta.
        </p>
      )}

      <section className="ds-card plans-tab__pdi" aria-labelledby="plans-tab-pdi-title">
        <div className="plans-tab__label">
          <PlanTypeBadge type="PDI" />
          <span id="plans-tab-pdi-title" className="plans-tab__label-text">
            PDI vigente
          </span>
        </div>
        {activePdi ? (
          <>
            <h3 className="plans-tab__title">{activePdi.title}</h3>
            <p className="plans-tab__meta">Vigência: {formatValidity(activePdi)}</p>
            <PlanProgress plan={activePdi} />
            {activePdi.nextReviewDate && (
              <p className="plans-tab__meta">
                Próxima revisão: {formatDate(activePdi.nextReviewDate)}
              </p>
            )}
            <div className="plans-tab__actions">
              <Link className="ds-btn ds-btn--secondary" to={planRoutes.detail(activePdi.id)}>
                Ver plano completo
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="plans-tab__empty">Nenhum PDI ativo</p>
            {canEdit && (
              <div className="plans-tab__actions">
                <Link
                  className="ds-btn ds-btn--secondary"
                  to={planRoutes.newPlan({ studentId, type: "PDI" })}
                >
                  Criar PDI
                </Link>
              </div>
            )}
          </>
        )}
      </section>

      <section className="plans-tab__plans" aria-labelledby="plans-tab-list-title">
        <div className="plans-tab__plans-head">
          <h3 id="plans-tab-list-title" className="plans-tab__section-title">
            Planos
          </h3>
          {canEdit && (
            <Link
              className="ds-btn ds-btn--primary plans-tab__new"
              to={planRoutes.newPlan({ studentId })}
            >
              Criar novo plano
            </Link>
          )}
        </div>
        {plans.length === 0 ? (
          <p className="plans-tab__empty">Nenhum plano para este paciente</p>
        ) : (
          <ul className="plans-list">
            {plans.map((p) => (
              <PlanListItem key={p.id} plan={p} showPatient={false} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export { PatientPlansTab };
