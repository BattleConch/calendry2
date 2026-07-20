import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Calendar as CalIcon, CheckSquare, StickyNote } from "lucide-react";
import { dayjs, smartDateTime } from "@/lib/dates";
import MiniMonth from "@/components/MiniMonth";
import { useTagsCtx } from "@/lib/tags";

export default function LeftSidebar({ cursor, setCursor, openCreate, events, tasks = [], view, onOpenDetail }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const close = () => setMenuOpen(false);
  const { getColor } = useTagsCtx();

  const now = dayjs();
  const startOfToday = now.startOf("day");

  // Combine upcoming events and tasks with due dates, sort by time
  const upcomingEvents = events
    .filter((e) => dayjs(e.start).isAfter(startOfToday))
    .map((e) => ({ kind: "event", date: dayjs(e.start), item: e }));

  const upcomingTasks = tasks
    .filter((t) => t.due && !t.completed && dayjs(t.due).isAfter(startOfToday))
    .map((t) => ({ kind: "task", date: dayjs(t.due), item: t }));

  const upcoming = [...upcomingEvents, ...upcomingTasks]
    .sort((a, b) => a.date - b.date)
    .slice(0, 6);

  return (
    <aside className="w-64 shrink-0 border-r border-ivory-300 bg-ivory-100 flex flex-col p-6 gap-8 overflow-y-auto">
      {/* Create button */}
      <div className="relative">
        <button
          onClick={() => setMenuOpen((v) => !v)}
          data-testid="create-button"
          className="w-full flex items-center gap-3 px-5 py-3 rounded-full bg-white border border-ivory-300 shadow-[0_1px_0_rgba(74,63,53,0.04),0_8px_20px_-16px_rgba(74,63,53,0.35)] text-clay-700 hover:shadow-[0_1px_0_rgba(74,63,53,0.06),0_16px_28px_-16px_rgba(74,63,53,0.35)] transition-all"
        >
          <motion.span animate={{ rotate: menuOpen ? 45 : 0 }} className="text-clay-700">
            <Plus className="w-4 h-4" />
          </motion.span>
          <span className="font-medium">Create</span>
        </button>

        <AnimatePresence>
          {menuOpen && (
            <>
              {/* Invisible full-screen backdrop — clicks outside the menu close it */}
              <div className="fixed inset-0 z-10" onClick={close} aria-hidden />
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.2 }}
                className="absolute left-0 right-0 mt-2 bg-white border border-ivory-300 rounded-2xl p-2 shadow-lg z-20"
              >
              {[
                { k: "event", label: "Event",  Icon: CalIcon,     color: "text-clay-600" },
                { k: "task",  label: "Task",   Icon: CheckSquare, color: "text-olive-500" },
                { k: "note",  label: "Note",   Icon: StickyNote,  color: "text-clay-500" },
              ].map(({ k, label, Icon, color }) => (
                <button
                  key={k}
                  onClick={() => { setMenuOpen(false); openCreate(k); }}
                  data-testid={`create-${k}`}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-clay-700 hover:bg-ivory-200 transition-colors text-left"
                >
                  <Icon className={`w-4 h-4 ${color}`} />
                  <span>{label}</span>
                </button>
              ))}
            </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Upcoming — events + tasks with deadlines, sorted chronologically */}
      <div>
        <div className="text-xs uppercase tracking-widest text-clay-500 mb-3">Upcoming</div>
        {upcoming.length === 0 ? (
          <div className="text-sm text-clay-500 italic">Nothing coming up</div>
        ) : (
          <ul className="space-y-2" data-testid="upcoming-list">
            {upcoming.map(({ kind, date, item }) => {
              const color = getColor(item);
              const isTask = kind === "task";
              return (
                <li
                  key={`${kind}-${item.id}`}
                  className="text-sm text-clay-700 flex items-start gap-2 group cursor-pointer rounded-lg -mx-1 px-1 py-1 hover:bg-ivory-200/60 transition-colors"
                  onClick={(ev) => {
                    if (!isTask) setCursor(date);
                    onOpenDetail?.(kind, item, ev);
                  }}
                  data-testid={`sidebar-upcoming-${kind}-${item.id}`}
                >
                  {isTask ? (
                    /* Task indicator: small checkbox-style square */
                    <span
                      className="mt-1 w-3 h-3 rounded-sm border-2 shrink-0"
                      style={{ borderColor: color }}
                    />
                  ) : (
                    /* Event indicator: filled dot */
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: color }}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-medium group-hover:text-clay-800 leading-snug">
                      {item.title}
                    </div>
                    <div className="text-xs text-clay-500">
                      {smartDateTime(date, { dateFmt: "MMM D" })}
                      {!isTask && item.end && ` – ${dayjs(item.end).format("h:mm A")}`}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Mini month at bottom */}
      <div className="mt-auto">
        <MiniMonth cursor={cursor} view={view} onSelect={(d) => setCursor(d)} events={events} tasks={tasks} />
      </div>
    </aside>
  );
}
