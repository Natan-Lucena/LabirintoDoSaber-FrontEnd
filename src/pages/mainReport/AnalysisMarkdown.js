// Minimal, SAFE markdown renderer for the AI analysis (gap-e1-3 §2.8): headings, lists,
// paragraphs, **bold** and *italic*. Builds React elements only (no innerHTML), so any
// HTML in the text is shown literally.
import React from "react";

function renderInline(text, keyPrefix) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const token = m[0];
    if (token.startsWith("**")) out.push(<strong key={`${keyPrefix}-${i++}`}>{token.slice(2, -2)}</strong>);
    else out.push(<em key={`${keyPrefix}-${i++}`}>{token.slice(1, -1)}</em>);
    last = m.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function AnalysisMarkdown({ text }) {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let para = [];
  let list = null; // { ordered, items }

  const flushPara = () => {
    if (para.length) {
      blocks.push({ kind: "p", text: para.join(" ") });
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push({ kind: list.ordered ? "ol" : "ul", items: list.items });
      list = null;
    }
  };

  lines.forEach((raw) => {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
      return;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      flushPara();
      flushList();
      blocks.push({ kind: h[1].length <= 2 ? "h3" : "h4", text: h[2] });
      return;
    }
    const ul = /^[-*•]\s+(.*)$/.exec(line);
    const ol = /^\d+[.)]\s+(.*)$/.exec(line);
    if (ul || ol) {
      flushPara();
      const ordered = !!ol;
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((ul || ol)[1]);
      return;
    }
    flushList();
    para.push(line);
  });
  flushPara();
  flushList();

  return (
    <div className="report-md">
      {blocks.map((b, i) => {
        if (b.kind === "h3") return <h3 key={i} className="report-md__h3">{renderInline(b.text, i)}</h3>;
        if (b.kind === "h4") return <h4 key={i} className="report-md__h4">{renderInline(b.text, i)}</h4>;
        if (b.kind === "ul" || b.kind === "ol") {
          const Tag = b.kind;
          return (
            <Tag key={i} className="report-md__list">
              {b.items.map((it, j) => (
                <li key={j}>{renderInline(it, `${i}-${j}`)}</li>
              ))}
            </Tag>
          );
        }
        return <p key={i} className="report-md__p">{renderInline(b.text, i)}</p>;
      })}
    </div>
  );
}
