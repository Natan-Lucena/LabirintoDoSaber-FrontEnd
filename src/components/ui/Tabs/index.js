import React from "react";

export default function Tabs({
  items = [],
  value,
  onChange,
  idPrefix,
  block = false,
  ariaLabel,
  className = "",
}) {
  const enabled = items.filter((item) => !item.disabled);

  const handleKeyDown = (event, index) => {
    const current = enabled.findIndex((item) => item.key === items[index].key);
    let next = -1;
    if (event.key === "ArrowRight") next = (current + 1) % enabled.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + enabled.length) % enabled.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = enabled.length - 1;
    if (next < 0 || enabled.length === 0) return;

    event.preventDefault();
    const target = enabled[next];
    if (onChange) onChange(target.key);
    const el = document.getElementById(`${idPrefix}-tab-${target.key}`);
    if (el) el.focus();
  };

  const classes = ["ds-segmented", block ? "ds-segmented--block" : "", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} role="tablist" aria-label={ariaLabel}>
      {items.map((item, index) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${item.key}`}
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${item.key}`}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            className={`ds-segmented__item${active ? " is-active" : ""}`}
            onClick={() => onChange && onChange(item.key)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {item.label}
            {item.badge !== undefined && item.badge !== null && item.badge !== "" && (
              <span className="ds-badge ds-badge--neutral">{item.badge}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ idPrefix, tabKey, active, children }) {
  return (
    <div
      role="tabpanel"
      id={`${idPrefix}-panel-${tabKey}`}
      aria-labelledby={`${idPrefix}-tab-${tabKey}`}
      hidden={!active}
    >
      {children}
    </div>
  );
}
