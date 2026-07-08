import React, { useState, useEffect, useMemo, forwardRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { dayjs, monthGrid, isToday, sameDay, startOfWeek } from "@/lib/dates";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTagsCtx } from "@/lib/tags";

const MiniMonth = forwardRef(function MiniMonth(
  { cursor, view, onSelect, events = [], tasks = [], onCellRef },
  ref,
) {
  const [month, setMonth] = useState(dayjs(cursor).startOf("month"));
  const [dir, setDir] = useState(0);
  const prevCursorRef = React.useRef(cursor);

  // Only follow cursor when the cursor itself changed to a different month.
  // Independent mini-nav (mini-prev/mini-next) must not be pulled back.
  useEffect(() => {
    const prevMonth = dayjs(prevCursorRef.current).startOf("month");
    const curMonth = dayjs(cursor).startOf("month");
    if (!prevMonth.isSame(curMonth, "month")) {
      setDir(curMonth.isAfter(month) ? 1 : -1);
      setMonth(curMonth);
    }
    prevCursorRef.current = cursor;
  }, [cursor, month]);

  const changeMonth = (delta) => {
    setDir(delta);
    setMonth((m) => m.add(delta, "month"));
  };

  const { getColor } = useTagsCtx();

  // Aggregate events / tasks per day (of the currently rendered month) for dot indicators
  const eventDotsByDay = useMemo(() => {
    const map = {};
    events.forEach((e) => {
      const k = dayjs(e.start).format("YYYY-MM-DD");
      (map[k] = map[k] || []).push({ color: getColor(e) });
    });
    return map;
  }, [events, getColor]);

  const taskDotsByDay = useMemo(() => {
    const map = {};
    tasks.forEach((t) => {
      if (!t.due) return;
      const k = dayjs(t.due).format("YYYY-MM-DD");
      (map[k] = map[k] || []).push({ color: getColor(t) });
    });
    return map;
  }, [tasks, getColor]);

  return (
    <div
      ref={ref}
      className="rounded-2xl border border-ivory-300 bg-white/60 p-3 overflow-hidden"
      data-testid="mini-month"
    >
      <div className="flex items-center justify-between mb-2 px-1">
        <button
          className="p-1 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors"
          onClick={() => changeMonth(-1)}
          data-testid="mini-prev"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <AnimatePresence mode="wait">
          <motion.div
            key={month.format("YYYY-MM")}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="font-serif text-sm text-clay-700"
          >
            {month.format("MMMM YYYY")}
          </motion.div>
        </AnimatePresence>
        <button
          className="p-1 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors"
          onClick={() => changeMonth(1)}
          data-testid="mini-next"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-7 text-[10px] text-clay-500 text-center mb-1">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={i}>{d}</div>
        ))}
      </div>

      <div className="relative overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout" custom={dir}>
          <motion.div
            key={month.format("YYYY-MM")}
            custom={dir}
            initial={{ x: dir === 0 ? 0 : dir * 60, opacity: dir === 0 ? 1 : 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -dir * 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
          >
            <MonthGrid
              month={month}
              cursor={cursor}
              view={view}
              onSelect={onSelect}
              eventDotsByDay={eventDotsByDay}
              taskDotsByDay={taskDotsByDay}
              onCellRef={onCellRef}
            />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
});

function MonthGrid({ month, cursor, view, onSelect, eventDotsByDay, taskDotsByDay, onCellRef }) {
  const days = monthGrid(month);
  const monthIndex = month.month();
  const weeks = useMemo(() => Array.from({ length: 6 }, (_, i) => days.slice(i * 7, i * 7 + 7)), [days]);

  // Determine which week row (within the rendered month) contains the cursor
  const cursorWeekStart = startOfWeek(cursor).format("YYYY-MM-DD");
  const highlightRowIndex = weeks.findIndex((wk) => wk[0].format("YYYY-MM-DD") === cursorWeekStart);
  const showRowHighlight = view === "week" && highlightRowIndex >= 0;
  const showDayHighlight = view === "day" && dayjs(cursor).isSame(month, "month");

  return (
    <div className="relative">
      {/* Week row highlight */}
      <AnimatePresence>
        {showRowHighlight && (
          <motion.div
            layoutId="mini-week-highlight"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `calc(${highlightRowIndex} * (2.25rem + 0.25rem))`,
              height: "2.25rem",
            }}
            className="rounded-full bg-clay-700/[0.06] border border-clay-700/[0.14] pointer-events-none z-0"
          />
        )}
      </AnimatePresence>

      <div className="grid grid-cols-7 gap-y-1 text-center relative z-10">
        {days.map((d) => {
          const inMonth = d.month() === monthIndex;
          const isCursor = sameDay(d, cursor);
          const t = isToday(d);
          const key = d.format("YYYY-MM-DD");
          const evDots = (eventDotsByDay[key] || []).slice(0, 3);
          const tkDots = (taskDotsByDay[key] || []).slice(0, 3);

          return (
            <div
              key={key}
              className="relative flex flex-col items-center justify-start h-9"
              ref={(el) => onCellRef && onCellRef(key, el)}
            >
              {/* Day-view highlight (single cell) */}
              {showDayHighlight && isCursor && (
                <motion.span
                  layoutId="mini-day-highlight"
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-clay-700/[0.09] border border-clay-700/[0.18] z-0"
                />
              )}
              <button
                onClick={() => onSelect(d)}
                className={`relative z-10 h-6 w-6 rounded-full text-[11px] transition-colors
                  ${inMonth ? "text-clay-700" : "text-clay-400"}
                  ${t && !isCursor ? "font-semibold" : ""}
                  ${isCursor && view !== "week" && view !== "day" ? "bg-clay-700 text-ivory-100" : "hover:bg-ivory-200"}
                `}
                data-testid={`mini-day-${key}`}
              >
                {d.date()}
              </button>
              {(evDots.length > 0 || tkDots.length > 0) && (
                <div className="flex items-center justify-center gap-0.5 mt-0.5 h-1.5">
                  {evDots.map((e, i) => (
                    <span
                      key={"e" + i}
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: e.color }}
                    />
                  ))}
                  {tkDots.map((tk, i) => (
                    <span
                      key={"t" + i}
                      className="w-1.5 h-1.5 rounded-full border"
                      style={{ borderColor: tk.color, borderWidth: 1.5 }}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default MiniMonth;
