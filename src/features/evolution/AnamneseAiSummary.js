// Seam: rendered by F2's patient detail (src/pages/patientsDetails) as the "Anamnese" tab block.
// Props: { student, canEdit, isOwner }  (see ROUTES_AND_SEAMS.md §3)
// Generation permission is decided by the server (403 is handled in the panel), so canEdit/isOwner
// do not hide the button.
import React from "react";
import AnamneseSummaryPanel from "./AnamneseSummaryPanel";

export default function AnamneseAiSummary({ student }) {
  if (!student?.id) return null;
  return (
    <section className="asum-seam" aria-labelledby="asum-seam-title">
      <h3 id="asum-seam-title" className="asum__title">
        Síntese da anamnese
      </h3>
      <AnamneseSummaryPanel studentId={student.id} compact />
    </section>
  );
}

export { AnamneseAiSummary };
