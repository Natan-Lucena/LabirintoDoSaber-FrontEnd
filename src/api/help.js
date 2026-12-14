// F1 endpoint module: help centre (gap-e5 §10.1; mobile src/api/endpoints/help.ts).
//   HelpTutorial = { id, order, title (<=80), description (<=200), durationSeconds (>0),
//                    featured (at most one true), videoUrl? (https, MP4 or HLS), thumbnailUrl?,
//                    steps? (<=10, required without videoUrl) }
import api from "./client";

/** GET /help/tutorials (Bearer) -> HelpTutorial[] ordered by `order`; an empty list is valid. */
export async function listHelpTutorials() {
  const { data } = await api.get("/help/tutorials");
  return Array.isArray(data) ? data : [];
}
