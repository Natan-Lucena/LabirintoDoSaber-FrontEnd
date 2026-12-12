// Seam: printable renderer (gap-e5 §8.6). Props: { task, childName? }
// Renders the A4 sheet from task.content (kind "printable") as React: text is escaped by React.
// Printing is window.print() from the page (src/lib/share.js printPage).
// Mirrors M:src/features/activities/printable/printableHtml.ts (Sequência renders, unlike mobile #225).
import React from "react";
import "./printable.css";

const MAX_ANSWER_LINES = 5;
const BLANK_NAME = "______________________________";

function lineCount(item) {
  const n = Math.trunc(Number(item && item.answerLines) || 0);
  return Math.min(MAX_ANSWER_LINES, Math.max(0, n));
}

function itemParts(item) {
  const text = typeof item.text === "string" ? item.text.trim() : "";
  const image = typeof item.imageUrl === "string" ? item.imageUrl.trim() : "";
  return { text, image };
}

function ItemBody({ item }) {
  const { text, image } = itemParts(item);
  const lines = lineCount(item);
  return (
    <span className="prt-sheet__item">
      {image ? <img className="prt-sheet__img" src={image} alt="" /> : null}
      {text ? <span>{text}</span> : null}
      {Array.from({ length: lines }, (_, i) => (
        <span className="prt-sheet__line" key={i} style={{ display: "block" }} />
      ))}
    </span>
  );
}

export function printableContentOf(task) {
  const content = task && task.content;
  if (!content || content.kind !== "printable" || !Array.isArray(content.items)) return null;
  return content;
}

export function PrintableSheet({ task, childName }) {
  const content = printableContentOf(task);
  if (!content) return null;

  const name = typeof childName === "string" ? childName.trim() : "";
  const items = content.items.filter((item) => {
    if (!item || typeof item !== "object") return false;
    const { text, image } = itemParts(item);
    return Boolean(text || image);
  });

  let list;
  if (content.layout === "GRID") {
    const rows = [];
    for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
    list = (
      <table className="prt-sheet__grid">
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((item, c) => (
                <td key={item.id || c}>
                  <ItemBody item={item} />
                </td>
              ))}
              {row.length === 1 ? <td /> : null}
            </tr>
          ))}
        </tbody>
      </table>
    );
  } else if (content.layout === "SEQUENCE") {
    const cells = [];
    items.forEach((item, index) => {
      if (index > 0) {
        cells.push(
          <span className="prt-sheet__arrow" key={`a${index}`} aria-hidden="true">
            &rarr;
          </span>,
        );
      }
      cells.push(
        <div className="prt-sheet__seq-item" key={item.id || index}>
          <ItemBody item={item} />
        </div>,
      );
    });
    list = <div className="prt-sheet__sequence">{cells}</div>;
  } else {
    list = (
      <ol className="prt-sheet__list">
        {items.map((item, index) => (
          <li key={item.id || index}>
            <ItemBody item={item} />
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div className="prt-paper">
      <article className="prt-sheet" aria-label="Folha para impressão">
        <h2 className="prt-sheet__title">{content.title}</h2>
        <div className="prt-sheet__meta">
          <span>Nome: {name || BLANK_NAME}</span>
          <span>Data: ____/____/________</span>
        </div>
        <p className="prt-sheet__instructions">{content.instructions}</p>
        {list}
      </article>
    </div>
  );
}

export default PrintableSheet;
