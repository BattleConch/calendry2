import React, { useMemo } from "react";
import { motion } from "framer-motion";
import { dayjs, weekDays, monthGrid, HOURS, isToday, sameDay } from "@/lib/dates";

// -------- Helpers --------
function eventsOnDay(events, day) {
  return events.filter((e) => sameDay(e.start, day));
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
      style={{
        background: bg + "22",
        borderColor: bg + "44",
        color: bg,
        ...style,
      }}
      className={`rounded-lg border px-2 py-1 text-left w-full truncate shadow-[inset_0_0_0_1px_rgba(255,255,255,0.5)] hover:shadow-sm transition-all ${
        compact ? "text-[11px]" : "text-xs"
      }`}
      data-testid={`event-${e.id}`}
    >
      <span className="font-medium">{e.title || "Untitled"}</span>
      {!compact && (
        <span className="ml-1 opacity-70">{dayjs(e.start).format("h:mm A")}</span>
      )}
    </motion.button>
  );
}

// -------- DAY --------
export function DayView({ cursor, events, onCreate, onEdit, onToday }) {
  const dayEvents = eventsOnDay(events, cursor);
  const t = isToday(cursor);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex items-stretch border-b border-ivory-300">
        <TodayCell onToday={onToday} />
        <div className="flex-1 py-3 px-6 flex items-center gap-3">
          <div className="text-xs uppercase tracking-widest text-clay-500">
            {cursor.format("dddd")}
          </div>
          <div
            className={`font-serif text-xl ${
              t ? "w-8 h-8 rounded-full bg-clay-700 text-ivory-100 flex items-center justify-center text-base" : "text-clay-700"
            }`}
          >
            {cursor.date()}
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        <AllDayRow events={dayEvents.filter((e) => e.allDay)} />
        <HourGrid
          days={[cursor]}
          events={events}
          onCreate={onCreate}
          onEdit={onEdit}
          singleCol
        />
      </div>
    </div>
  );
}

// -------- WEEK --------
export function WeekView({ cursor, events, onCreate, onEdit, onToday }) {
  const days = weekDays(cursor);
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-ivory-300">
        <TodayCell onToday={onToday} />
        {days.map((d) => {
          const t = isToday(d);
          return (
            <div
              key={d.format("YYYY-MM-DD")}
              className="px-3 py-3 border-l border-ivory-300 text-center"
              data-testid={`week-header-${d.format("YYYY-MM-DD")}`}
            >
              <div className="text-[10px] uppercase tracking-widest text-clay-500">
                {d.format("ddd")}
              </div>
              <div
                className={`font-serif text-xl mt-1 ${
                  t ? "inline-flex items-center justify-center w-9 h-9 rounded-full bg-clay-700 text-ivory-100 text-lg" : "text-clay-700"
                }`}
              >
                {d.date()}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto">
        <AllDayRow
          events={events.filter(
            (e) =>
              e.allDay &&
              days.some((d) => sameDay(e.start, d)),
          )}
          days={days}
        />
        <HourGrid days={days} events={events} onCreate={onCreate} onEdit={onEdit} />
      </div>
    </div>
  );
}

function TodayCell({ onToday }) {
  return (
    <button
      onClick={onToday}
      data-testid="today-button"
      className="w-16 flex items-center justify-center text-xs text-clay-500 hover:text-clay-700 transition-colors border-r border-ivory-300"
    >
      <span className="border border-ivory-300 rounded-full px-2 py-1">Today</span>
    </button>
  );
}

function AllDayRow({ events, days }) {
  return (
    <div className={`grid ${days ? "grid-cols-[64px_repeat(7,1fr)]" : "grid-cols-[64px_1fr]"} border-b border-ivory-300 min-h-[36px]`}>
      <div className="text-[10px] text-clay-500 px-2 py-2 text-right">all-day</div>
      {days ? (
        days.map((d) => (
          <div key={d.format("YYYY-MM-DD")} className="border-l border-ivory-300 px-1 py-1 space-y-1">
            {events.filter((e) => sameDay(e.start, d)).map((e) => (
              <EventChip key={e.id} e={e} compact />
            ))}
          </div>
        ))
      ) : (
        <div className="px-1 py-1 space-y-1">
          {events.map((e) => <EventChip key={e.id} e={e} compact />)}
        </div>
      )}
    </div>
  );
}

function HourGrid({ days, events, onCreate, onEdit, singleCol }) {
  const cols = singleCol ? "grid-cols-[64px_1fr]" : "grid-cols-[64px_repeat(7,1fr)]";
  return (
    <div className={`grid ${cols}`}>
      {/* Time column */}
      <div className="border-r border-ivory-300">
        {HOURS.map((h) => (
          <div key={h} className="h-14 relative text-[10px] text-clay-500 pr-2 text-right">
            <span className="absolute right-2 -top-1.5 bg-white px-1">
              {h === 0 ? "" : dayjs().hour(h).minute(0).format("h A")}
            </span>
          </div>
        ))}
      </div>
      {/* Day columns */}
      {days.map((d) => (
        <div key={d.format("YYYY-MM-DD")} className="relative border-l border-ivory-300">
          {HOURS.map((h) => (
            <div
              key={h}
              className="h-14 border-b border-ivory-300/60 hover:bg-ivory-100/60 transition-colors cursor-pointer"
              onClick={() => onCreate(d.hour(h).minute(0))}
              data-testid={`slot-${d.format("YYYY-MM-DD")}-${h}`}
            />
          ))}
          {/* Timed events */}
          {events
            .filter((e) => !e.allDay && sameDay(e.start, d))
            .map((e) => {
              const start = dayjs(e.start);
              const end = e.end ? dayjs(e.end) : start.add(1, "hour");
              const top = (start.hour() + start.minute() / 60) * 56;
              const height = Math.max(
                24,
                ((end.hour() * 60 + end.minute() - (start.hour() * 60 + start.minute())) / 60) * 56 - 4,
              );
              return (
                <div
                  key={e.id}
                  className="absolute left-1 right-1"
                  style={{ top, height }}
                >
                  <EventChip e={e} onClick={onEdit} style={{ height: "100%" }} />
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}

// -------- MONTH --------
export function MonthView({ cursor, events, onCreate, onEdit, onSelectDay, onToday }) {
  const days = monthGrid(cursor);
  const monthIndex = cursor.month();
  const weeks = useMemo(() => Array.from({ length: 6 }, (_, i) => days.slice(i * 7, i * 7 + 7)), [days]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-ivory-300">
        <TodayCell onToday={onToday} />
        {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d) => (
          <div
            key={d}
            className="px-3 py-3 border-l border-ivory-300 text-center text-[10px] uppercase tracking-widest text-clay-500"
          >
            {d}
          </div>
        ))}
      </div>

      <div className="flex-1 grid grid-rows-6">
        {weeks.map((wk, i) => (
          <div key={i} className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-ivory-300 last:border-b-0">
            <div />
            {wk.map((d) => {
              const inMonth = d.month() === monthIndex;
              const t = isToday(d);
              const list = eventsOnDay(events, d);
              return (
                <motion.div
                  key={d.format("YYYY-MM-DD")}
                  onClick={() => {
                    onSelectDay?.(d);
                    onCreate(d.hour(9).minute(0));
                  }}
                  whileHover={{ backgroundColor: "rgba(242,239,235,0.5)" }}
                  className={`border-l border-ivory-300 p-2 relative overflow-hidden cursor-pointer ${
                    !inMonth ? "bg-ivory-100/50" : ""
                  }`}
                  data-testid={`month-cell-${d.format("YYYY-MM-DD")}`}
                >
                  <div className="flex justify-start">
                    {t ? (
                      <span className="font-serif w-7 h-7 rounded-full bg-clay-700 text-ivory-100 flex items-center justify-center text-sm">
                        {d.date()}
                      </span>
                    ) : (
                      <span
                        className={`font-serif text-sm ${inMonth ? "text-clay-700" : "text-clay-400"}`}
                      >
                        {d.date()}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 space-y-1">
                    {list.slice(0, 3).map((e) => (
                      <EventChip key={e.id} e={e} onClick={onEdit} compact />
                    ))}
                    {list.length > 3 && (
                      <div className="text-[10px] text-clay-500 pl-1">+{list.length - 3} more</div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
