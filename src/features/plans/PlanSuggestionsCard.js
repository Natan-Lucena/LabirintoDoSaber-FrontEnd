// Seam: rendered by Home. Props: none. Hidden while loading, on error and at 0.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listPlanSuggestions } from "../../api/plans";
import { planRoutes, suggestionsCountLabel } from "./planUtils";
import "./suggestionsCard.css";

export default function PlanSuggestionsCard() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listPlanSuggestions("PENDING")
      .then((list) => {
        if (!cancelled) setCount(list.length);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!count) return null;

  return (
    <Link className="plans-card" to={planRoutes.suggestions()}>
      <span className="plans-card__icon" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false">
          <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z" />
          <path d="M19 15l.8 1.7 1.7.8-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8L19 15z" />
        </svg>
      </span>
      <span className="plans-card__body">
        <span className="plans-card__title">{suggestionsCountLabel(count)}</span>
        <span className="plans-card__text">
          Veja o que a IA propõe para os planos dos seus pacientes.
        </span>
      </span>
      <svg className="plans-card__chevron" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <polyline points="9 6 15 12 9 18" />
      </svg>
    </Link>
  );
}

export { PlanSuggestionsCard };
