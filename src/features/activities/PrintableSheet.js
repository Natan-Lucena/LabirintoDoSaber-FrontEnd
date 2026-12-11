// STUB created by F0 Foundation. Owner: F4. Replace the body; keep the export and props.
// Seam: printable renderer (gap-e5 §8.6). Props: { task, childName? }
// Renders the A4 sheet; printing is window.print() from the page (src/lib/share.js printPage).
import React from "react";

export default function PrintableSheet({ task, childName }) {
  const title = (task && task.content && task.content.title) || (task && task.prompt) || "Atividade";
  return (
    <div className="ds-empty">
      <h3 className="ds-empty__title">{title}</h3>
      <p className="ds-empty__text">Pré-visualização em construção.</p>
    </div>
  );
}

export { PrintableSheet };
