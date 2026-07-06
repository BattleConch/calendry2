import React from "react";
import { motion } from "framer-motion";
import { Plus, ArrowRight } from "lucide-react";
import { dayjs, weekDays, isToday, sameDay, HOURS } from "@/lib/dates";
import { useAuth } from "@/lib/auth";

export default function HomePage({ events, tasks, notes, cursor, onCreate, onEditEvent, onEditTask, onEditNote, goToTab }) {
  const { user } = useAuth();
  const now = dayjs();
  const greet = now.hour() < 5 ? "Still up" : now.hour() < 12 ? "Good morning" : now.hour() < 18 ? "Good afternoon" : "Good evening";
  const todayEvents = events.filter((e) => sameDay(e.start, now)).sort((a, b) => new Date(a.start) - new Date(b.start));
  const upcoming = events.filter((e) => dayjs(e.start).isAfter(now)).sort((a, b) => new Date(a.start) - new Date(b.start)).slice(0, 5);
  const pending = tasks.filter((t) => !t.completed).slice(0, 6);
  const recentNotes = notes.slice(0, 4);
  const days = weekDays(now);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-10 py-10">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-10">
          <div className="text-xs uppercase tracking-widest text-clay-500 mb-2">{now.format("dddd, MMMM D")}</div>
          <h1 className="font-serif text-5xl md:text-6xl tracking-tight text-clay-700">
            {greet},<span className="italic text-clay-500"> {user?.name || "friend"}</span>.
          </h1>
          <p className="text-clay-500 mt-3 max-w-xl">
            {todayEvents.length === 0 && pending.length === 0
              ? "A quiet day ahead. A good moment to plan or write something down."
              : `${todayEvents.length} event${todayEvents.length === 1 ? "" : "s"} · ${pending.length} open task${pending.length === 1 ? "" : "s"} on your plate.`}
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Today Timeline */}
          <Section title="Today" onGo={() => goToTab("calendar")} testid="home-today" span="lg:col-span-2">
            <MiniTimeline events={todayEvents} onEdit={onEditEvent} onCreate={() => onCreate("event", now.hour(9).minute(0))} />
          </Section>

          {/* Tasks */}
          <Section title="Tasks" onGo={() => goToTab("tasks")} testid="home-tasks">
            <div className="space-y-1">
              {pending.length === 0 && <Empty label="All caught up." />}
              {pending.map((t) => (
                <button
                  key={t.id}
                  onClick={() => onEditTask(t)}
                  data-testid={`home-task-${t.id}`}
                  className="w-full flex items-start gap-3 py-2 text-left group"
                >
                  <span
                    className="mt-1 w-4 h-4 rounded-md border-2 border-ivory-400 group-hover:border-olive-500 shrink-0"
                    style={t.tag?.color ? { borderColor: t.tag.color } : undefined}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-clay-700 truncate">{t.title}</div>
                    {t.due && <div className="text-[11px] text-clay-500">{dayjs(t.due).format("ddd, MMM D · h:mm A")}</div>}
                  </div>
                </button>
              ))}
              <button
                onClick={() => onCreate("task")}
                data-testid="home-add-task"
                className="w-full mt-2 rounded-xl border-2 border-dashed border-ivory-400 text-clay-500 hover:border-clay-500 hover:text-clay-700 px-3 py-2 text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add task
              </button>
            </div>
          </Section>

          {/* Upcoming */}
          <Section title="Upcoming" onGo={() => goToTab("calendar")} testid="home-upcoming">
            <div className="space-y-3">
              {upcoming.length === 0 && <Empty label="Nothing scheduled." />}
              {upcoming.map((e) => (
                <button
                  key={e.id}
                  onClick={() => onEditEvent(e)}
                  data-testid={`home-upcoming-${e.id}`}
                  className="w-full flex items-start gap-3 text-left group"
                >
                  <span className="mt-1 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: e.color || "#735E4F" }} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-clay-700 group-hover:text-clay-800 truncate">{e.title}</div>
                    <div className="text-[11px] text-clay-500">{dayjs(e.start).format("ddd, MMM D · h:mm A")}</div>
                  </div>
                </button>
              ))}
            </div>
          </Section>

          {/* Notes */}
          <Section title="Notes" onGo={() => goToTab("notes")} testid="home-notes" span="lg:col-span-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recentNotes.length === 0 && <Empty label="No notes yet." />}
              {recentNotes.map((n) => (
                <button
                  key={n.id}
                  onClick={() => onEditNote(n)}
                  data-testid={`home-note-${n.id}`}
                  className="relative overflow-hidden bg-ivory-50 border border-ivory-300 rounded-2xl p-4 text-left hover:shadow-sm hover:-translate-y-0.5 transition-all"
                >
                  <span className="absolute top-0 left-0 h-full w-1" style={{ background: n.color || "#735E4F" }} />
                  <div className="font-serif text-lg text-clay-700 pl-2">{n.title || "Untitled"}</div>
                  {n.body && <div className="text-xs text-clay-500 line-clamp-2 mt-1 pl-2">{n.body}</div>}
                </button>
              ))}
            </div>
          </Section>
        </div>

        {/* Week strip preview */}
        <div className="mt-8 rounded-3xl border border-ivory-300 bg-white/70 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs uppercase tracking-widest text-clay-500">This week</div>
            <button onClick={() => goToTab("calendar")} className="text-xs text-clay-500 hover:text-clay-700 inline-flex items-center gap-1">
              Open calendar <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {days.map((d) => {
              const list = events.filter((e) => sameDay(e.start, d));
              const t = isToday(d);
              return (
                <div key={d.format("YYYY-MM-DD")} className={`rounded-2xl p-3 border ${t ? "border-clay-700 bg-ivory-100" : "border-ivory-300 bg-ivory-50"}`}>
                  <div className="text-[10px] uppercase tracking-widest text-clay-500">{d.format("ddd")}</div>
                  <div className={`font-serif text-2xl mt-1 ${t ? "text-clay-800" : "text-clay-700"}`}>{d.date()}</div>
                  <div className="mt-2 space-y-1 min-h-[30px]">
                    {list.slice(0, 2).map((e) => (
                      <div key={e.id} className="text-[10px] truncate rounded px-1.5 py-0.5" style={{ background: (e.color || "#735E4F") + "22", color: e.color || "#735E4F" }}>
                        {e.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, onGo, testid, span, children }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className={`rounded-3xl border border-ivory-300 bg-white/70 p-6 ${span || ""}`}
      data-testid={testid}
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-serif text-xl text-clay-700">{title}</h2>
        {onGo && (
          <button onClick={onGo} className="text-xs text-clay-500 hover:text-clay-700 inline-flex items-center gap-1">
            View all <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>
      {children}
    </motion.section>
  );
}

function Empty({ label }) {
  return <div className="text-sm italic text-clay-400 py-3">{label}</div>;
}

function MiniTimeline({ events, onEdit, onCreate }) {
  if (events.length === 0) {
    return (
      <button onClick={onCreate} className="w-full rounded-2xl border-2 border-dashed border-ivory-400 text-clay-500 hover:border-clay-500 hover:text-clay-700 p-6 flex flex-col items-center gap-2 transition-colors">
        <Plus className="w-4 h-4" />
        <span className="text-sm">Nothing today — schedule something</span>
      </button>
    );
  }
  return (
    <div className="space-y-2">
      {events.map((e) => (
        <button
          key={e.id}
          onClick={() => onEdit(e)}
          data-testid={`home-event-${e.id}`}
          className="w-full flex items-stretch gap-3 rounded-2xl border border-ivory-300 bg-ivory-50 hover:bg-white transition-colors p-3 text-left"
        >
          <div className="w-1 rounded-full shrink-0" style={{ background: e.color || "#735E4F" }} />
          <div className="flex-1 min-w-0">
            <div className="font-serif text-lg text-clay-700 truncate">{e.title}</div>
            <div className="text-xs text-clay-500">
              {dayjs(e.start).format("h:mm A")} – {dayjs(e.end || dayjs(e.start).add(1, "hour")).format("h:mm A")}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
