import React, { useEffect, useState } from "react";
import "./style.css";

const WEEK_DAYS = ["D", "S", "T", "Q", "Q", "S", "S"]; // domingo primeiro

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// markedDates: Set de chaves "YYYY-MM-DD" com agendamentos (recebem um ponto)
// weekStartsOn: 0 (domingo, padrão) ou 1 (segunda).
// selectOnMonthChange: ao trocar de mês, também seleciona o dia 1 (ou hoje, no mês atual).
function MiniCalendar({
  selectedDate,
  onSelectDate,
  markedDates,
  weekStartsOn = 0,
  selectOnMonthChange = false,
}) {
  const base = selectedDate || new Date();
  const [viewYear, setViewYear] = useState(base.getFullYear());
  const [viewMonth, setViewMonth] = useState(base.getMonth());

  const selectedKeyForView = selectedDate ? toDateKey(selectedDate) : null;
  useEffect(() => {
    if (!selectedKeyForView) return;
    const [y, m] = selectedKeyForView.split("-").map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
  }, [selectedKeyForView]);

  const offset = weekStartsOn === 1 ? 1 : 0;
  const weekDays = WEEK_DAYS.slice(offset).concat(WEEK_DAYS.slice(0, offset));
  const startWeekday = (new Date(viewYear, viewMonth, 1).getDay() - offset + 7) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const cells = [];
  for (let i = startWeekday - 1; i >= 0; i--) {
    cells.push({
      day: daysInPrevMonth - i,
      outside: true,
      date: new Date(viewYear, viewMonth - 1, daysInPrevMonth - i),
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, outside: false, date: new Date(viewYear, viewMonth, d) });
  }
  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    cells.push({
      day: nextDay,
      outside: true,
      date: new Date(viewYear, viewMonth + 1, nextDay),
    });
    nextDay++;
  }

  const todayKey = toDateKey(new Date());
  const selectedKey = selectedDate ? toDateKey(selectedDate) : null;

  const changeMonth = (delta) => {
    const target = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
    if (selectOnMonthChange && onSelectDate) {
      const now = new Date();
      const isCurrent =
        target.getFullYear() === now.getFullYear() && target.getMonth() === now.getMonth();
      onSelectDate(isCurrent ? now : target);
    }
  };
  const goPrevMonth = () => changeMonth(-1);
  const goNextMonth = () => changeMonth(1);

  return (
    <div className="mini-cal ds-mini-cal">
      <div className="mini-cal-header">
        <button
          type="button"
          className="mini-cal-nav"
          aria-label="Mês anterior"
          onClick={goPrevMonth}
        >
          &#8249;
        </button>
        <span className="mini-cal-month" aria-live="polite">
          {MONTHS[viewMonth]} {viewYear}
        </span>
        <button
          type="button"
          className="mini-cal-nav"
          aria-label="Próximo mês"
          onClick={goNextMonth}
        >
          &#8250;
        </button>
      </div>

      <div className="mini-cal-grid mini-cal-weekdays">
        {weekDays.map((d, i) => (
          <span key={i} className="mini-cal-weekday">
            {d}
          </span>
        ))}
      </div>

      <div className="mini-cal-grid">
        {cells.map((cell, i) => {
          const key = toDateKey(cell.date);
          const classNames = ["mini-cal-day"];
          if (cell.outside) classNames.push("outside");
          if (key === todayKey) classNames.push("today");
          if (selectedKey && key === selectedKey) classNames.push("selected");
          if (markedDates && markedDates.has(key)) classNames.push("marked");
          return (
            <button
              key={i}
              type="button"
              className={classNames.join(" ")}
              aria-pressed={selectedKey === key}
              aria-label={`${cell.date.getDate()} de ${MONTHS[cell.date.getMonth()]} de ${cell.date.getFullYear()}`}
              onClick={() => onSelectDate && onSelectDate(cell.date)}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default MiniCalendar;
