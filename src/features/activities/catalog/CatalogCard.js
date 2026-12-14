// One tile of the activity catalog (a TaskSummary, a notebook or a group).
// The whole tile is a single button: its accessible name is the title.
import React from "react";
import { taskIconKind, taskMetadata, toneStyle, isLibraryTask } from "../taskUtils";
import { FolderIcon, BookIcon, taskIcon } from "./icons";

export function CatalogCard({ title, subtitle, tone, icon, thumbnailUrl, badges = [], onClick, className = "" }) {
  const style = toneStyle(tone);
  return (
    <button
      type="button"
      className={`atv-card atv-card--tile${className ? ` ${className}` : ""}`}
      aria-label={title}
      onClick={onClick}
    >
      <span className="atv-card-header" style={{ background: style.background }}>
        {thumbnailUrl ? (
          <img className="atv-card-thumb" src={thumbnailUrl} alt="" loading="lazy" />
        ) : (
          <span className="atv-card-icon" style={{ color: style.icon }}>
            {icon}
          </span>
        )}
      </span>
      <span className="atv-card-body">
        <span className="atv-card-title">{title}</span>
        {subtitle ? <span className="atv-card-desc">{subtitle}</span> : null}
        {badges.length > 0 ? (
          <span className="atv-card-meta">
            {badges.map((b) => (
              <span key={b.label} className={`ds-badge${b.neutral ? " ds-badge--neutral" : ""}`}>
                {b.label}
              </span>
            ))}
          </span>
        ) : null}
      </span>
    </button>
  );
}

export function TaskCard({ item, onOpen }) {
  const badges = isLibraryTask(item) ? [{ label: "Pronta" }] : [];
  return (
    <CatalogCard
      title={item.title}
      subtitle={taskMetadata(item)}
      tone={item.tone}
      icon={taskIcon(taskIconKind(item))}
      thumbnailUrl={item.thumbnailUrl}
      badges={badges}
      onClick={() => onOpen(item)}
    />
  );
}

export function NotebookCard({ title, subtitle, tone, foreign, onClick }) {
  return (
    <CatalogCard
      title={title}
      subtitle={subtitle}
      tone={tone}
      icon={<BookIcon />}
      badges={foreign ? [{ label: "De outro profissional", neutral: true }] : []}
      onClick={onClick}
    />
  );
}

export function GroupCard({ title, subtitle, tone, onClick }) {
  return <CatalogCard title={title} subtitle={subtitle} tone={tone} icon={<FolderIcon />} onClick={onClick} />;
}

export function SkeletonCards({ count = 4 }) {
  return (
    <div className="atv-grid" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div className="atv-card atv-card-skeleton" key={i}>
          <div className="atv-card-header atv-skeleton-header">
            <span className="ds-skeleton atv-skeleton-icon" />
          </div>
          <div className="atv-card-body">
            <span className="ds-skeleton ds-skeleton--text" style={{ width: "60%" }} />
            <span className="ds-skeleton ds-skeleton--text" style={{ width: "85%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default CatalogCard;
