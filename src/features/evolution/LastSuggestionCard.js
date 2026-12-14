// "Sugestão da última evolução" (B6), offered to the session-setup screens.
// Props: { studentId }. Renders nothing while loading, on error or when there is no suggestion.
// Cost: getLastNextSessionSuggestion = 1 list call + up to 3 detail calls, made once per studentId.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getLastNextSessionSuggestion } from "../../api/evolution";
import { formatSessionDate } from "./format";
import "./evolution-read.css";

export default function LastSuggestionCard({ studentId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    setData(null);
    if (!studentId) return undefined;
    let active = true;
    getLastNextSessionSuggestion(studentId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [studentId]);

  if (!data) return null;
  return (
    <section className="ds-card evr-highlight" aria-label="Sugestão da última evolução">
      <h3 className="evr-highlight__title">Sugestão da última evolução</h3>
      <p className="evr-text" style={{ padding: 0 }}>{data.suggestion}</p>
      <p className="evr-highlight__meta">
        Evolução de {formatSessionDate(data.sessionDate)}
      </p>
      <Link to={`/evolucao/${data.evolutionId}`} className="ds-link">
        Ver evolução
      </Link>
    </section>
  );
}

export { LastSuggestionCard };
