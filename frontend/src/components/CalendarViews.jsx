import React, { useMemo, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { dayjs, weekDays, monthGrid, HOURS, isToday, sameDay } from "@/lib/dates";

const HOUR_H = 56; // px per hour row

function eventsOnDay(events, day) {
  return events.filter((e) => sameDay(e.start, day));
}
function tasksOnDay(tasks, day) {
  return tasks.filter((t) => t.due && sameDay(t.due, day));
}

function EventChip({ e, onClick, style, compact }) {
  const bg = e.color || "#735E4F";
  return (
    <motion.button
      layout
      onClick={(ev) => {
        ev.stopPropagation();
        onClick?.(e);
      }}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.98 }}
      style={{ background: bg + "3D", borderColor: bg + "80", color: bg, ...style }}
      className={`rounded-lg border px-2 py-1 text-left w-full truncate hover:shadow-sm transition-all ${
        compact ? "text-[11px]" : "text-xs"
      }`}
      data-testid={`event-${e.id}`}
    >
      <span className="font-medium">{e.title || "Untitled"}</span>
      {!compact && <span className="ml-1 opacity-70">{dayjs(e.start).format("h:mm A")}</span>}
    </motion.button>
  );
}

function TaskPill({ t, onClick }) {
  const c = t.tagColor || t.tag?.color || "#735E4F";
  return (
    <motion.button
      layout
      onClick={(ev) => {
        ev.stopPropagation();
        onClick?.(t);
      }}
      whileHover={{ y: -1 }}
      style={{ borderColor: c, color: c }}
      className={`rounded-lg border-2 bg-transparent px-2 py-0.5 text-[11px] w-full truncate ${
        t.completed ? "line-through opacity-60" : ""
      }`}
      data-testid={`task-pill-${t.id}`}
    >
      <span className="font-medium">✓ {t.title || "Task"}</span>
    </motion.button>
  );
}

function TodayButton({ onToday }) {
  return (
    <button
      onClick={onToday}
      data-testid="today-button"
      className="text-xs text-clay-600 hover:text-clay-800 hover:bg-ivory-200 border border-ivory-300 rounded-lg px-2.5 py-1.5 transition-all active:scale-95 shadow-[0_1px_0_rgba(74,63,53,0.03)]"
    >
      Today
    </button>
  );
}

// -------- DAY --------
export function DayView({ cursor, events, tasks, onCreate, onEdit, onEditTask, onToday, direction = 0 }) {
  const t = isToday(cursor);
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="grid grid-cols-[64px_1fr] border-b border-ivory-300 items-center">
        <div className="flex items-center justify-center py-3 border-r border-ivory-300">
          <TodayButton onToday={onToday} />
        </div>
        <div className="py-3 px-6 flex items-center gap-3">
          <div className="text-xs uppercase tracking-widest text-clay-500">{cursor.format("dddd")}</div>
          <div className={`font-serif text-2xl ${t ? "w-9 h-9 rounded-full bg-clay-700 text-ivory-100 flex items-center justify-center text-lg" : "text-clay-700"}`}>
            {cursor.date()}
          </div>
        </div>
      </div>
      <SlidingBody cursorKey={cursor.format("YYYY-MM-DD")} direction={direction}>
        <AllDayRow days={[cursor]} events={events} tasks={tasks} onEditEvent={onEdit} onEditTask={onEditTask} singleCol />
        <HourGrid days={[cursor]} events={events} onCreate={onCreate} onEdit={onEdit} singleCol />
      </SlidingBody>
    </div>
  );
}

// -------- WEEK --------
export function WeekView({ cursor, events, tasks, onCreate, onEdit, onEditTask, onToday, direction = 0 }) {
  const days = weekDays(cursor);
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-ivory-300 items-center">
        <div className="flex items-center justify-center py-3 border-r border-ivory-300">
          <TodayButton onToday={onToday} />
        </div>
        {days.map((d) => {
          const t = isToday(d);
          return (
            <div key={d.format("YYYY-MM-DD")} className="px-2 py-3 border-l border-ivory-300 text-center">
              <div className="text-[10px] uppercase tracking-widest text-clay-500">{d.format("ddd")}</div>
              <div className={`font-serif text-xl mt-1 mx-auto ${t ? "inline-flex items-center justify-center w-9 h-9 rounded-full bg-clay-700 text-ivory-100 text-lg" : "text-clay-700"}`}>
                {d.date()}
              </div>
            </div>
          );
        })}
      </div>
      <SlidingBody cursorKey={days[0].format("YYYY-MM-DD")} direction={direction}>
        <AllDayRow days={days} events={events} tasks={tasks} onEditEvent={onEdit} onEditTask={onEditTask} />
        <HourGrid days={days} events={events} onCreate={onCreate} onEdit={onEdit} />
      </SlidingBody>
    </div>
  );
}

// -------- MONTH --------
export function MonthView({ cursor, events, tasks, onCreate, onEdit, onEditTask, onSelectDay, onToday, direction = 0 }) {
  const days = monthGrid(cursor);
  const monthIndex = cursor.month();
  const weeks = useMemo(() => Array.from({ length: 6 }, (_, i) => days.slice(i * 7, i * 7 + 7)), [days]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-ivory-300 items-center">
        <div className="flex items-center justify-center py-3 border-r border-ivory-300">
          <TodayButton onToday={onToday} />
        </div>
        {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d) => (
          <div key={d} className="px-3 py-3 border-l border-ivory-300 text-center text-[10px] uppercase tracking-widest text-clay-500">
            {d}
          </div>
        ))}
      </div>
      <SlidingBody cursorKey={cursor.format("YYYY-MM")} direction={direction}>
        <div className="grid grid-rows-6 h-full">
          {weeks.map((wk, i) => (
            <div key={i} className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-ivory-300 last:border-b-0">
              <div />
              {wk.map((d) => {
                const inMonth = d.month() === monthIndex;
                const t = isToday(d);
                const list = eventsOnDay(events, d);
                const tks = tasksOnDay(tasks || [], d);
                return (
                  <motion.div
                    key={d.format("YYYY-MM-DD")}
                    onClick={() => {
                      onSelectDay?.(d);
                      onCreate(d.hour(9).minute(0));
                    }}
                    whileHover={{ backgroundColor: "rgba(242,239,235,0.5)" }}
                    className={`border-l border-ivory-300 p-2 relative overflow-hidden cursor-pointer ${!inMonth ? "bg-ivory-100/50" : ""}`}
                    data-testid={`month-cell-${d.format("YYYY-MM-DD")}`}
                  >
                    <div>
                      {t ? (
                        <span className="font-serif w-7 h-7 rounded-full bg-clay-700 text-ivory-100 inline-flex items-center justify-center text-sm">
                          {d.date()}
                        </span>
                      ) : (
                        <span className={`font-serif text-sm ${inMonth ? "text-clay-700" : "text-clay-400"}`}>{d.date()}</span>
                      )}
                    </div>
                    <div className="mt-1 space-y-1">
                      {tks.slice(0, 2).map((tk) => (
                        <TaskPill key={tk.id} t={tk} onClick={onEditTask} />
                      ))}
                      {list.slice(0, 3 - Math.min(tks.length, 2)).map((e) => (
                        <EventChip key={e.id} e={e} onClick={onEdit} compact />
                      ))}
                      {(list.length + tks.length) > 3 && (
                        <div className="text-[10px] text-clay-500 pl-1">+{list.length + tks.length - 3} more</div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ))}
        </div>
      </SlidingBody>
    </div>
  );
}

function SlidingBody({ cursorKey, direction, children }) {
  return (
    <div className="flex-1 overflow-hidden relative">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={cursorKey}
          initial={{ x: direction >= 0 ? 40 : -40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: direction >= 0 ? -40 : 40, opacity: 0 }}
          transition={{ type: "spring", stiffness: 280, damping: 32 }}
          className="absolute inset-0 overflow-y-auto"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function AllDayRow({ days, events, tasks, onEditEvent, onEditTask, singleCol }) {
  const cols = singleCol ? "grid-cols-[64px_1fr]" : "grid-cols-[64px_repeat(7,minmax(0,1fr))]";
  return (
    <div className={`grid ${cols} border-b border-ivory-300 min-h-[36px]`}>
      <div className="text-[10px] text-clay-500 px-2 py-2 text-right border-r border-ivory-300">all-day</div>
      {days.map((d) => (
        <div key={d.format("YYYY-MM-DD")} className="border-l border-ivory-300 px-1 py-1 space-y-1 min-h-[36px]">
          {events.filter((e) => e.allDay && sameDay(e.start, d)).map((e) => (
            <EventChip key={e.id} e={e} onClick={onEditEvent} compact />
          ))}
          {(tasks || []).filter((t) => t.due && sameDay(t.due, d)).map((t) => (
            <TaskPill key={t.id} t={t} onClick={onEditTask} />
          ))}
        </div>
      ))}
    </div>
  );
}

function HourGrid({ days, events, onCreate, onEdit, singleCol }) {
  const cols = singleCol ? "grid-cols-[64px_1fr]" : "grid-cols-[64px_repeat(7,minmax(0,1fr))]";
  const [drag, setDrag] = useState(null); // { dayKey, startY, endY }
  const gridRef = useRef(null);

  const onMouseDown = (day, e) => {
    if (e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    setDrag({ day, dayKey: day.format("YYYY-MM-DD"), startY: y, endY: y });
    e.preventDefault();
  };

  const onMouseMove = (e) => {
    if (!drag) return;
    const colEl = document.querySelector(`[data-daycol="${drag.dayKey}"]`);
    if (!colEl) return;
    const rect = colEl.getBoundingClientRect();
    const y = Math.max(0, Math.min(24 * HOUR_H, e.clientY - rect.top));
    setDrag((d) => ({ ...d, endY: y }));
  };

  const onMouseUp = () => {
    if (!drag) return;
    const startMin = Math.round((Math.min(drag.startY, drag.endY) / HOUR_H) * 60 / 15) * 15;
    const endMin = Math.round((Math.max(drag.startY, drag.endY) / HOUR_H) * 60 / 15) * 15;
    const startD = drag.day.startOf("day").add(startMin, "minute");
    const endD = drag.day.startOf("day").add(Math.max(endMin, startMin + 30), "minute");
    setDrag(null);
    if (Math.abs(drag.endY - drag.startY) > 4) {
      onCreate(startD, endD);
    } else {
      onCreate(startD);
    }
  };

  return (
    <div
      ref={gridRef}
      className={`grid ${cols} select-none`}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={() => drag && setDrag(null)}
    >
      <div className="border-r border-ivory-300">
        {HOURS.map((h) => (
          <div key={h} className="relative text-[10px] text-clay-500 pr-2 text-right" style={{ height: HOUR_H }}>
            <span className="absolute right-2 -top-1.5 bg-white px-1">
              {h === 0 ? "" : dayjs().hour(h).minute(0).format("h A")}
            </span>
          </div>
        ))}
      </div>
      {days.map((d) => {
        const dk = d.format("YYYY-MM-DD");
        const isDragging = drag && drag.dayKey === dk;
        return (
          <div
            key={dk}
            data-daycol={dk}
            className="relative border-l border-ivory-300"
            onMouseDown={(e) => onMouseDown(d, e)}
          >
            {HOURS.map((h) => (
              <div
                key={h}
                className="border-b border-ivory-300/60 hover:bg-ivory-100/60 transition-colors"
                style={{ height: HOUR_H }}
                data-testid={`slot-${dk}-${h}`}
              />
            ))}
            {events.filter((e) => !e.allDay && sameDay(e.start, d)).map((e) => {
              const start = dayjs(e.start);
              const end = e.end ? dayjs(e.end) : start.add(1, "hour");
              const top = (start.hour() + start.minute() / 60) * HOUR_H;
              const height = Math.max(24, ((end.diff(start, "minute")) / 60) * HOUR_H - 4);
              return (
                <div key={e.id} className="absolute left-1 right-1" style={{ top, height }}>
                  <EventChip e={e} onClick={onEdit} style={{ height: "100%" }} />
                </div>
              );
            })}
            {isDragging && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute left-1 right-1 pointer-events-none rounded-lg border-2 border-dashed border-clay-700/60 bg-clay-700/[0.06]"
                style={{
                  top: Math.min(drag.startY, drag.endY),
                  height: Math.max(20, Math.abs(drag.endY - drag.startY)),
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
