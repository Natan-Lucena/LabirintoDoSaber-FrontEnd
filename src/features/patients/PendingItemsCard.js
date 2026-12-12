import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./PendingItemsCard.css";
import Avatar from "../../components/ui/Avatar";
import { useToast } from "../../components/ui/Toast";
import { listStudents, listStudentOverview } from "../../api/students";
import { followPending, pendingLabel, visiblePendings } from "./overview";

// Home seam: "Pendências" of active patients. Props: { limit?: number } (default 5).
export default function PendingItemsCard({ limit = 5 } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [state, setState] = useState({ status: "loading", students: [], overview: [] });
  const mountedRef = useRef(true);

  const load = useCallback(async (silent) => {
    if (!silent) setState((s) => ({ ...s, status: s.status === "ok" ? "ok" : "loading" }));
    try {
      const [students, overview] = await Promise.all([
        listStudents("ACTIVE"),
        listStudentOverview("ACTIVE"),
      ]);
      if (mountedRef.current) setState({ status: "ok", students, overview });
    } catch (err) {
      if (mountedRef.current) setState((s) => ({ ...s, status: "error" }));
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load(false);
    const onFocus = () => {
      if (document.visibilityState === "visible") load(true);
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [load]);

  const rows = useMemo(() => {
    const byId = {};
    state.overview.forEach((o) => {
      if (o && o.studentId != null) byId[o.studentId] = o;
    });
    return state.students
      .map((s) => ({ student: s, pendings: visiblePendings(byId[s.id]) }))
      .filter((r) => r.pendings.length > 0)
      .sort(
        (a, b) =>
          b.pendings.length - a.pendings.length ||
          String(a.student.name || "").localeCompare(String(b.student.name || ""), "pt-BR", {
            sensitivity: "base",
          })
      );
  }, [state.students, state.overview]);

  if (state.status === "loading") {
    return (
      <section className="ds-card pic-card" aria-busy="true" aria-label="Pendências">
        <h2 className="ds-card__title">Pendências</h2>
        <div className="pic-skeleton" aria-hidden="true">
          <span className="ds-skeleton ds-skeleton--text" />
          <span className="ds-skeleton ds-skeleton--text" style={{ width: "60%" }} />
        </div>
      </section>
    );
  }

  if (state.status === "error") {
    return (
      <section className="ds-card pic-card">
        <h2 className="ds-card__title">Pendências</h2>
        <div className="pic-error" role="alert">
          <p className="pic-error-text">Não foi possível carregar as pendências.</p>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => load(false)}>
            Tentar novamente
          </button>
        </div>
      </section>
    );
  }

  if (rows.length === 0) return null;

  const shown = rows.slice(0, limit);

  return (
    <section className="ds-card pic-card">
      <h2 className="ds-card__title">Pendências</h2>
      <ul className="pic-list">
        {shown.map(({ student, pendings }) => (
          <li key={student.id} className="pic-row">
            <button
              type="button"
              className="pic-patient"
              onClick={() => navigate(`/alunos/${encodeURIComponent(student.id)}`)}
            >
              <Avatar src={student.photoUrl} name={student.name} size={36} />
              <span className="pic-name">{student.name}</span>
            </button>
            <div className="pic-chips">
              {pendings.map((p, i) => (
                <button
                  key={`${p.kind}-${p.targetId || i}`}
                  type="button"
                  className="ds-chip pic-chip"
                  onClick={() => followPending({ pending: p, studentId: student.id, navigate, toast })}
                >
                  {pendingLabel(p)}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {rows.length > shown.length && (
        <Link className="ds-link pic-more" to="/alunos" state={{ filter: "pendings" }}>
          Ver todos
        </Link>
      )}
    </section>
  );
}

export { PendingItemsCard };
