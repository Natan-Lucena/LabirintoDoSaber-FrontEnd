// /planos/sugestoes — review pending AI suggestions (gap-e1-3 §2.9 "Suggestions").
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../../components/ui/NavBar";
import { BackChevronIcon } from "../../components/ui/BackIcons";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import {
  acceptPlanSuggestion,
  dismissPlanSuggestion,
  getPlan,
  listPlanSuggestions,
} from "../../api/plans";
import { getApiError, messageFor } from "../../api/client";
import {
  SUGGESTION_ERRORS,
  planRoutes,
  suggestionChangeLabel,
} from "../../features/plans/planUtils";
import "./suggestions.css";

export default function PlanSuggestionsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [plans, setPlans] = useState({});
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(null); // { id, action }
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    setError(false);
    try {
      const list = await listPlanSuggestions("PENDING");
      const ids = [...new Set(list.map((s) => s.planId))];
      const results = await Promise.allSettled(ids.map((id) => getPlan(id)));
      if (!alive.current) return;
      const map = {};
      results.forEach((r, i) => {
        if (r.status === "fulfilled" && r.value) map[ids[i]] = r.value;
      });
      setPlans(map);
      setItems(list);
    } catch {
      if (!alive.current) return;
      setError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const goBack = () => {
    if (window.history.length > 1 && window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate("/planos");
    }
  };

  const remove = (id) => setItems((cur) => (cur || []).filter((s) => s.id !== id));

  async function act(suggestion, action) {
    if (busy) return;
    setBusy({ id: suggestion.id, action });
    try {
      if (action === "accept") {
        await acceptPlanSuggestion(suggestion.id);
        toast.success("Sugestão aceita");
      } else {
        await dismissPlanSuggestion(suggestion.id);
        toast.success("Sugestão descartada");
      }
      if (alive.current) remove(suggestion.id);
    } catch (err) {
      const code = getApiError(err).code;
      if (code === "SUGGESTION_NOT_APPLICABLE") {
        toast.info(SUGGESTION_ERRORS.SUGGESTION_NOT_APPLICABLE);
        if (alive.current) remove(suggestion.id);
      } else if (code === "SUGGESTION_ALREADY_RESOLVED") {
        toast.info(SUGGESTION_ERRORS.SUGGESTION_ALREADY_RESOLVED);
        if (alive.current) load();
      } else {
        toast.error(messageFor(err, SUGGESTION_ERRORS));
      }
    } finally {
      if (alive.current) setBusy(null);
    }
  }

  return (
    <div className="ds-page plans-sug-page">
      <Navbar activePage="resources" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <button type="button" className="ds-back-link" onClick={goBack}>
              <BackChevronIcon />
              <span>Voltar</span>
            </button>
            <h1 className="ds-page-header__title">Sugestões da IA</h1>
            <p className="ds-page-header__subtitle">
              Revise o que a IA propõe para os planos dos seus pacientes.
            </p>
          </div>
        </header>

        {error ? (
          <ErrorState
            message="Não foi possível carregar as sugestões."
            onRetry={() => {
              setItems(null);
              load();
            }}
            retryLabel="Tentar de novo"
          />
        ) : !items ? (
          <LoadingState message="Carregando sugestões..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="Nenhuma sugestão para revisar"
            text="Peça sugestões na página de um plano ativo."
            actions={
              <Link className="ds-btn ds-btn--primary" to="/planos">
                Ver planos
              </Link>
            }
          />
        ) : (
          <ul className="plans-sug-list" aria-live="polite">
            {items.map((s) => {
              const plan = plans[s.planId];
              const mine = busy && busy.id === s.id;
              return (
                <li key={s.id} className="ds-card plans-sug-card">
                  <p className="plans-sug-card__patient">{s.studentName}</p>
                  <p className="plans-sug-card__plan">
                    <Link className="ds-link" to={planRoutes.detail(s.planId)}>
                      {plan ? `${plan.type} · ${plan.title}` : "Ver plano"}
                    </Link>
                  </p>
                  <p className="plans-sug-card__text">{s.text}</p>
                  <p className="plans-sug-card__change">{suggestionChangeLabel(s, plan)}</p>
                  <div className="plans-sug-card__actions">
                    <button
                      type="button"
                      className="ds-btn ds-btn--primary ds-btn--sm"
                      disabled={!!busy}
                      onClick={() => act(s, "accept")}
                    >
                      {mine && busy.action === "accept" ? "Aguarde..." : "Aceitar"}
                    </button>
                    <button
                      type="button"
                      className="ds-btn ds-btn--secondary ds-btn--sm"
                      disabled={!!busy}
                      onClick={() => act(s, "dismiss")}
                    >
                      {mine && busy.action === "dismiss" ? "Aguarde..." : "Descartar"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
