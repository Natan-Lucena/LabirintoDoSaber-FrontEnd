// STUB created by F0 Foundation. Owner: F5. Replace the body; keep the export and props.
// Seam: used by F5's session player and by F4 for previews ("Jogar").
// Props: { task, onFinish(result), preview }
//   result = { completed, correct, attempts, errors, durationMs } (gap-e5 §8.4), called once.
//   preview = true -> practice mode, nothing is sent to the API.
import React from "react";

export default function GamePlayer({ task, onFinish, preview = false }) {
  return (
    <div className="ds-empty">
      <h3 className="ds-empty__title">Tipo de atividade indisponível</h3>
      <p className="ds-empty__text">Os jogos estão em construção.</p>
    </div>
  );
}

export { GamePlayer };
