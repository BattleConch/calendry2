import React, { useMemo, useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Repeat } from "lucide-react";
import { dayjs, weekDays, monthGrid, HOURS, isToday, sameDay } from "@/lib/dates";
import { useTagsCtx } from "@/lib/tags";
import { summarizeRecurrence } from "@/lib/recurrence";

const HOUR_H = 56; // px per hour row
const SNAP_MIN = 15;

function eventsOnDay(events, day) {
  return events.filter((e) => sameDay(e.start, day));
}
function tasksOnDay(tasks, day) {
  return tasks.filter((t) => t.due && sameDay(t.due, day));
}

function contrastText(hex) {
  if (!hex) return "#fff";
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? "#3A3128" : "#FDFBF8";
}

// Fallback shown on Month cells / any dense list when there are more items
// than fit: a row of small colored dots (one per hidden item, capped) plus a
// "+N more" label. Clicking jumps into the day so the user can see everything.
function OverflowIndicator({ items, count, onSelectDay }) {
  const { getColor } = useTagsCtx();
  const dots = items.slice(0, 6);
  return (
    <button
      type="button"
      onClick={(ev) => {
        ev.stopPropagation();
        onSelectDay?.();
      }}
      data-testid="month-overflow"
      className="w-full flex items-center gap-1 pl-1 text-[10px] text-clay-500 hover:text-clay-700 transition-colors"
      title={items.map((it) => it.title).join(", ")}
    >
      <span className="flex items-center gap-0.5">
        {dots.map((it) => (
          <span key={it.id} className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: getColor(it) }} />
        ))}
      </span>
      <span>+{count} more</span>
    </button>
  );
}

function EventChip({ e, onClick, style, compact, draggableDnd, onDragHandleDown }) {
  const { getColor } = useTagsCtx();
  const bg = getColor(e);
  const fg = contrastText(bg);
  return (
    <motion.button
      layout
      onClick={(ev) => {
        ev.stopPropagation();
        onClick?.(e, ev);
      }}
      onMouseDown={onDragHandleDown}
      draggable={draggableDnd}
      onDragStart={
        draggableDnd
          ? (ev) => {
              ev.stopPropagation();
              ev.dataTransfer.setData("text/plain", JSON.stringify({ kind: "event", id: e.id }));
            }
          : undefined
      }
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.98 }}
      style={{ background: bg, color: fg, ...style }}
      className={`rounded-lg px-2 py-1 text-left w-full truncate shadow-sm hover:shadow-md transition-shadow cursor-grab active:cursor-grabbing ${
        compact ? "text-[11px]" : "text-xs"
      }`}
      data-testid={`event-${e.id}`}
    >
      <span className="inline-flex items-center gap-1">
        {e._isRecurring && (
          <span title={summarizeRecurrence(e.recurrence)} data-testid={`event-recurring-icon-${e.id}`}>
            <Repeat className="w-3 h-3 shrink-0 opacity-80" />
          </span>
        )}
        <span className="font-semibold">{e.title || "Untitled"}</span>
      </span>
      {!compact && (
        <span className="ml-1.5 opacity-85">
          {dayjs(e.start).format("h:mm A")}
          {" – "}
          {dayjs(e.end || dayjs(e.start).add(1, "hour")).format("h:mm A")}
        </span>
      )}
    </motion.button>
  );
}

function TaskPill({ t, onClick, draggableDnd, onDragHandleDown }) {
  const { getColor } = useTagsCtx();
  const c = getColor(t);
  return (
    <motion.button
      layout
      onClick={(ev) => {
        ev.stopPropagation();
        onClick?.(t, ev);
      }}
      onMouseDown={onDragHandleDown}
      draggable={draggableDnd}
      onDragStart={
        draggableDnd
          ? (ev) => {
              ev.stopPropagation();
              ev.dataTransfer.setData("text/plain", JSON.stringify({ kind: "task", id: t.id }));
            }
          : undefined
      }
      whileHover={{ y: -1 }}
      style={{ borderLeft: `4px solid ${c}`, background: c + "17", color: c }}
      className={`rounded-md pl-2 pr-2 py-0.5 text-[11px] w-full truncate text-left cursor-grab active:cursor-grabbing ${
        t.completed ? "line-through opacity-60" : ""
      }`}
      data-testid={`task-pill-${t.id}`}
    >
      <span className="font-medium inline-flex items-center gap-1">
        ✓ {t.title || "Task"}
        {t._isRecurring && (
          <span title={summarizeRecurrence(t.recurrence)} data-testid={`task-recurring-icon-${t.id}`}>
            <Repeat className="w-3 h-3 shrink-0 opacity-80" />
          </span>
        )}
      </span>
    </motion.button>
  );
}

// Google-Calendar-style current-time indicator: a red dot at the left edge
// with a line spanning the column, positioned at the current hour/minute.
// Re-renders every 30s so it drifts smoothly through the day.
function NowIndicator() {
  const [now, setNow] = useState(dayjs());
  useEffect(() => {
    const t = setInterval(() => setNow(dayjs()), 30000);
    return () => clearInterval(t);
  }, []);
  const top = (now.hour() + now.minute() / 60) * HOUR_H;
  return (
    <div
      className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
      style={{ top }}
      data-testid="now-indicator"
    >
      <span className="w-2.5 h-2.5 rounded-full shrink-0 -ml-[5px]" style={{ background: "#EA4335" }} />
      <div className="flex-1 h-[2px]" style={{ background: "#EA4335" }} />
    </div>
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
export function DayView({ cursor, events, tasks, onCreate, onEdit, onEditTask, onMoveEvent, onMoveTask, onMoveToDay, onToday, direction = 0 }) {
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
        <AllDayRow days={[cursor]} events={events} tasks={tasks} onEditEvent={onEdit} onEditTask={onEditTask} singleCol onMoveToDay={onMoveToDay} />
        <HourGrid days={[cursor]} events={events} tasks={tasks} onCreate={onCreate} onEdit={onEdit} onEditTask={onEditTask} onMoveEvent={onMoveEvent} onMoveTask={onMoveTask} singleCol />
      </SlidingBody>
    </div>
  );
}

// -------- WEEK --------
export function WeekView({ cursor, events, tasks, onCreate, onEdit, onEditTask, onMoveEvent, onMoveTask, onMoveToDay, onToday, direction = 0 }) {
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
        <AllDayRow days={days} events={events} tasks={tasks} onEditEvent={onEdit} onEditTask={onEditTask} onMoveToDay={onMoveToDay} />
        <HourGrid days={days} events={events} tasks={tasks} onCreate={onCreate} onEdit={onEdit} onEditTask={onEditTask} onMoveEvent={onMoveEvent} onMoveTask={onMoveTask} />
      </SlidingBody>
    </div>
  );
}

// -------- MONTH --------
export function MonthView({ cursor, events, tasks, onCreate, onEdit, onEditTask, onMoveToDay, onSelectDay, onToday, direction = 0 }) {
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
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={(ev) => {
                      ev.preventDefault();
                      try {
                        const data = JSON.parse(ev.dataTransfer.getData("text/plain"));
                        onMoveToDay?.(data.kind, data.id, d);
                      } catch {}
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
                      {(() => {
                        const shownTasks = Math.min(tks.length, 2);
                        const shownEvents = Math.min(list.length, Math.max(0, 3 - shownTasks));
                        const hiddenTasks = tks.slice(shownTasks);
                        const hiddenEvents = list.slice(shownEvents);
                        const hiddenCount = hiddenTasks.length + hiddenEvents.length;
                        return (
                          <>
                            {tks.slice(0, shownTasks).map((tk) => (
                              <TaskPill key={tk.id} t={tk} onClick={onEditTask} draggableDnd />
                            ))}
                            {list.slice(0, shownEvents).map((e) => (
                              <EventChip key={e.id} e={e} onClick={onEdit} compact draggableDnd />
                            ))}
                            {hiddenCount > 0 && (
                              <OverflowIndicator
                                items={[...hiddenTasks, ...hiddenEvents]}
                                count={hiddenCount}
                                onSelectDay={() => onSelectDay?.(d)}
                              />
                            )}
                          </>
                        );
                      })()}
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

function AllDayRow({ days, events, tasks, onEditEvent, onEditTask, singleCol, onMoveToDay }) {
  const cols = singleCol ? "grid-cols-[64px_1fr]" : "grid-cols-[64px_repeat(7,minmax(0,1fr))]";
  return (
    <div className={`grid ${cols} border-b border-ivory-300 min-h-[36px]`}>
      <div className="text-[10px] text-clay-500 px-2 py-2 text-right border-r border-ivory-300">all-day</div>
      {days.map((d) => (
        <div
          key={d.format("YYYY-MM-DD")}
          className="border-l border-ivory-300 px-1 py-1 space-y-1 min-h-[36px]"
          onDragOver={(ev) => onMoveToDay && ev.preventDefault()}
          onDrop={(ev) => {
            if (!onMoveToDay) return;
            ev.preventDefault();
            try {
              const data = JSON.parse(ev.dataTransfer.getData("text/plain"));
              onMoveToDay(data.kind, data.id, d);
            } catch {}
          }}
        >
          {events.filter((e) => e.allDay && sameDay(e.start, d)).map((e) => (
            <EventChip key={e.id} e={e} onClick={onEditEvent} compact draggableDnd={!!onMoveToDay} />
          ))}
          {(tasks || []).filter((t) => t.due && sameDay(t.due, d)).map((t) => (
            <TaskPill key={t.id} t={t} onClick={onEditTask} draggableDnd={!!onMoveToDay} />
          ))}
        </div>
      ))}
    </div>
  );
}

// ─── HourGrid ──────────────────────────────────────────────────────────────
// Handles both creation-drag (draw on empty space) and move-drag (reschedule
// existing items). Move-drag uses window-level listeners so the drag is never
// interrupted if the mouse briefly leaves the grid, and sets pointer-events:none
// on the dragged element so elementFromPoint can detect the underlying day column.
function HourGrid({ days, events, tasks, onCreate, onEdit, onEditTask, onMoveEvent, onMoveTask, singleCol }) {
  const cols = singleCol ? "grid-cols-[64px_1fr]" : "grid-cols-[64px_repeat(7,minmax(0,1fr))]";

  // ── Creation drag (draw on empty space) ──
  const [drag, setDrag] = useState(null); // { day, dayKey, startY, endY }

  // ── Move drag (reschedule) ──
  const [moveDrag, setMoveDrag] = useState(null);
  const moveDragRef = useRef(null); // always in sync with moveDrag state
  const wasDragRef = useRef(false);
  const onMoveEventRef = useRef(onMoveEvent);
  const onMoveTaskRef = useRef(onMoveTask);
  const singleColRef = useRef(singleCol);
  useEffect(() => { onMoveEventRef.current = onMoveEvent; }, [onMoveEvent]);
  useEffect(() => { onMoveTaskRef.current = onMoveTask; }, [onMoveTask]);
  useEffect(() => { singleColRef.current = singleCol; }, [singleCol]);

  // Commit or discard the current move-drag
  const commitMoveDrag = useCallback((m) => {
    if (!m) return;
    if (wasDragRef.current) {
      const rawMinuteDelta = (m.deltaY / HOUR_H) * 60;
      const snappedDelta = Math.round(rawMinuteDelta / SNAP_MIN) * SNAP_MIN;
      // Clamp so the item doesn't go past midnight
      const origMin = m.origMinuteOfDay;
      const newMinuteOfDay = Math.max(0, Math.min(23 * 60, origMin + snappedDelta));
      const newStart = m.overDay.startOf("day").add(newMinuteOfDay, "minute");
      if (m.kind === "event") {
        const newEnd = newStart.add(m.duration, "minute");
        onMoveEventRef.current?.(m.id, newStart.toISOString(), newEnd.toISOString());
      } else {
        onMoveTaskRef.current?.(m.id, newStart.toISOString());
      }
    }
    moveDragRef.current = null;
    setMoveDrag(null);
    setTimeout(() => { wasDragRef.current = false; }, 0);
  }, []);

  // Register window-level move + up listeners once — they read from the ref
  useEffect(() => {
    const onMove = (e) => {
      const m = moveDragRef.current;
      if (!m) return;
      const dy = e.clientY - m.startClientY;
      const dx = e.clientX - m.startClientX;
      if (Math.abs(dy) > 4 || Math.abs(dx) > 4) wasDragRef.current = true;

      let overDay = m.overDay;
      if (!singleColRef.current) {
        // The dragged element has pointer-events:none so elementFromPoint
        // sees the column div underneath it.
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const colEl = el?.closest?.("[data-daycol]");
        if (colEl) {
          const attr = colEl.getAttribute("data-daycol");
          if (attr) overDay = dayjs(attr);
        }
      }
      const updated = { ...m, deltaX: dx, deltaY: dy, overDay };
      moveDragRef.current = updated;
      setMoveDrag(updated);
    };

    const onUp = () => {
      commitMoveDrag(moveDragRef.current);
    };

    const onKey = (e) => {
      if (e.key === "Escape" && moveDragRef.current) {
        moveDragRef.current = null;
        setMoveDrag(null);
        wasDragRef.current = false;
      }
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("keydown", onKey);
    };
  }, [commitMoveDrag]);

  const startItemDrag = (ev, meta) => {
    ev.preventDefault();
    ev.stopPropagation();
    wasDragRef.current = false;
    const drag = {
      ...meta,
      startClientX: ev.clientX,
      startClientY: ev.clientY,
      deltaX: 0,
      deltaY: 0,
      overDay: meta.day,
    };
    moveDragRef.current = drag;
    setMoveDrag(drag);
  };

  // ── Creation drag handlers (on grid only) ──
  const onGridMouseDown = (day, e) => {
    if (e.button !== 0 || moveDrag) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    setDrag({ day, dayKey: day.format("YYYY-MM-DD"), startY: y, endY: y });
    e.preventDefault();
  };

  const onGridMouseMove = (e) => {
    if (moveDrag || !drag) return;
    const colEl = document.querySelector(`[data-daycol="${drag.dayKey}"]`);
    if (!colEl) return;
    const rect = colEl.getBoundingClientRect();
    const y = Math.max(0, Math.min(24 * HOUR_H, e.clientY - rect.top));
    setDrag((d) => d ? { ...d, endY: y } : d);
  };

  const onGridMouseUp = () => {
    if (moveDrag || !drag) return;
    const startMin = Math.round((Math.min(drag.startY, drag.endY) / HOUR_H) * 60 / 15) * 15;
    const endMin   = Math.round((Math.max(drag.startY, drag.endY) / HOUR_H) * 60 / 15) * 15;
    const startD = drag.day.startOf("day").add(startMin, "minute");
    const endD   = drag.day.startOf("day").add(Math.max(endMin, startMin + 30), "minute");
    setDrag(null);
    if (Math.abs(drag.endY - drag.startY) > 4) onCreate(startD, endD);
    else onCreate(startD);
  };

  const guardedClick = (handler) => (item, ev) => {
    if (wasDragRef.current) return;
    handler?.(item, ev);
  };

  // ── Ghost preview: where the item will land in the target column ──
  const ghostProps = useMemo(() => {
    if (!moveDrag || !wasDragRef.current) return null;
    const rawDelta = (moveDrag.deltaY / HOUR_H) * 60;
    const snapped = Math.round(rawDelta / SNAP_MIN) * SNAP_MIN;
    const newMin = Math.max(0, Math.min(23 * 60, moveDrag.origMinuteOfDay + snapped));
    const targetDayKey = moveDrag.overDay?.format("YYYY-MM-DD");
    const height = moveDrag.kind === "event"
      ? Math.max(24, (moveDrag.duration / 60) * HOUR_H - 4)
      : 22;
    return { top: (newMin / 60) * HOUR_H, height, targetDayKey };
  }, [moveDrag]);

  return (
    <div
      className={`grid ${cols} select-none`}
      onMouseMove={onGridMouseMove}
      onMouseUp={onGridMouseUp}
      onMouseLeave={() => { if (drag) setDrag(null); }}
    >
      {/* Hour labels */}
      <div className="border-r border-ivory-300">
        {HOURS.map((h) => (
          <div key={h} className="relative text-[10px] text-clay-500 pr-2 text-right" style={{ height: HOUR_H }}>
            <span className="absolute right-2 -top-1.5 bg-white px-1">
              {h === 0 ? "" : dayjs().hour(h).minute(0).format("h A")}
            </span>
          </div>
        ))}
      </div>

      {/* Day columns */}
      {days.map((d) => {
        const dk = d.format("YYYY-MM-DD");
        const isDragging = drag && drag.dayKey === dk;
        const dayTasks = (tasks || []).filter((t) => t.due && !t.allDay && sameDay(t.due, d));
        const isGhostTarget = ghostProps && ghostProps.targetDayKey === dk;

        return (
          <div
            key={dk}
            data-daycol={dk}
            className="relative border-l border-ivory-300"
            onMouseDown={(e) => onGridMouseDown(d, e)}
          >
            {/* Hour slots */}
            {HOURS.map((h) => (
              <div
                key={h}
                className="border-b border-ivory-300/60 hover:bg-ivory-100/60 transition-colors"
                style={{ height: HOUR_H }}
                data-testid={`slot-${dk}-${h}`}
              />
            ))}

            {/* Current-time indicator */}
            {isToday(d) && <NowIndicator />}

            {/* Ghost drop target */}
            {isGhostTarget && (
              <div
                className="absolute left-1 right-1 rounded-lg border-2 border-dashed pointer-events-none z-10"
                style={{
                  top: ghostProps.top,
                  height: ghostProps.height,
                  borderColor: "color-mix(in srgb, var(--clay-700) 50%, transparent)",
                  backgroundColor: "color-mix(in srgb, var(--clay-700) 6%, transparent)",
                }}
              />
            )}

            {/* Events */}
            {events.filter((e) => !e.allDay && sameDay(e.start, d)).map((e) => {
              const start    = dayjs(e.start);
              const end      = e.end ? dayjs(e.end) : start.add(1, "hour");
              const duration = end.diff(start, "minute");
              // Only treat this as an active drag once real pointer movement
              // has crossed the threshold (wasDragRef flips true inside the
              // window mousemove handler). If we applied the drag styling
              // (pointerEvents:none, transform, etc.) as soon as mousedown
              // fires, a plain click would lose its own hit-test at mouseup
              // time — the click event fires on whatever element is
              // underneath instead of the chip, so the detail popup never
              // opens and it looks like every click "goes to drag mode".
              const isDraggingThis = moveDrag && wasDragRef.current && moveDrag.kind === "event" && moveDrag.id === e.id;
              const top    = (start.hour() + start.minute() / 60) * HOUR_H;
              const height = Math.max(24, (duration / 60) * HOUR_H - 4);
              return (
                <div
                  key={e.id}
                  className="absolute left-1 right-1"
                  style={{
                    top,
                    height,
                    // Translate the visual position; pointer-events off so
                    // elementFromPoint sees the column underneath during drag.
                    transform: isDraggingThis
                      ? `translate(${moveDrag.deltaX}px, ${moveDrag.deltaY}px)`
                      : undefined,
                    zIndex: isDraggingThis ? 30 : 1,
                    cursor: isDraggingThis ? "grabbing" : undefined,
                    pointerEvents: isDraggingThis ? "none" : undefined,
                    opacity: isDraggingThis ? 0.85 : 1,
                    transition: isDraggingThis ? "none" : undefined,
                  }}
                >
                  <EventChip
                    e={e}
                    onClick={guardedClick(onEdit)}
                    style={{ height: "100%" }}
                    onDragHandleDown={
                      onMoveEvent
                        ? (ev) =>
                            startItemDrag(ev, {
                              kind: "event",
                              id: e.id,
                              day: d,
                              duration,
                              origMinuteOfDay: start.hour() * 60 + start.minute(),
                            })
                        : undefined
                    }
                  />
                </div>
              );
            })}

            {/* Tasks */}
            {dayTasks.map((tk) => {
              const start = dayjs(tk.due);
              const isDraggingThis = moveDrag && wasDragRef.current && moveDrag.kind === "task" && moveDrag.id === tk.id;
              const top    = (start.hour() + start.minute() / 60) * HOUR_H;
              const height = 22;
              return (
                <div
                  key={tk.id}
                  className="absolute left-1 right-1"
                  style={{
                    top,
                    height,
                    transform: isDraggingThis
                      ? `translate(${moveDrag.deltaX}px, ${moveDrag.deltaY}px)`
                      : undefined,
                    zIndex: isDraggingThis ? 30 : 1,
                    cursor: isDraggingThis ? "grabbing" : undefined,
                    pointerEvents: isDraggingThis ? "none" : undefined,
                    opacity: isDraggingThis ? 0.85 : 1,
                    transition: isDraggingThis ? "none" : undefined,
                  }}
                >
                  <TaskPill
                    t={tk}
                    onClick={guardedClick(onEditTask)}
                    onDragHandleDown={
                      onMoveTask
                        ? (ev) =>
                            startItemDrag(ev, {
                              kind: "task",
                              id: tk.id,
                              day: d,
                              duration: 30,
                              origMinuteOfDay: start.hour() * 60 + start.minute(),
                            })
                        : undefined
                    }
                  />
                </div>
              );
            })}

            {/* Creation drag preview */}
            {isDragging && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute left-1 right-1 pointer-events-none rounded-lg border-2 border-dashed border-clay-700/60 bg-clay-700/[0.06]"
                style={{
                  top:    Math.min(drag.startY, drag.endY),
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
