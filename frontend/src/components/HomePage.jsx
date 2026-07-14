import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, ArrowRight, LayoutGrid, Check, GripVertical, Eye, EyeOff, Maximize2, Minimize2 } from "lucide-react";
import { dayjs, weekDays, isToday, sameDay, smartDateTime } from "@/lib/dates";
import { useAuth } from "@/lib/auth";
import { useTagsCtx } from "@/lib/tags";

const LAYOUT_KEY = (uid) => `calendry.v1.${uid || "anon"}.homeLayout`;

// size: 1 = col-span-1, 2 = col-span-2, 3 = col-span-3
const DEFAULT_LAYOUT = [
  { id: "today",    visible: true, size: 2 },
  { id: "tasks",    visible: true, size: 1 },
  { id: "upcoming", visible: true, size: 1 },
  { id: "notes",    visible: true, size: 2 },
  { id: "week",     visible: true, size: 3 },
];

function loadLayout(uid) {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY(uid));
    if (!raw) return DEFAULT_LAYOUT;
    const saved = JSON.parse(raw);
    const ids = new Set(saved.map((w) => w.id));
    // Merge new widgets and ensure every entry has a size
    const merged = [...saved, ...DEFAULT_LAYOUT.filter((w) => !ids.has(w.id))];
    return merged.map((w) => ({
      ...w,
      size: w.size ?? DEFAULT_LAYOUT.find((d) => d.id === w.id)?.size ?? 1,
    }));
  } catch {
    return DEFAULT_LAYOUT;
  }
}
function saveLayout(uid, layout) {
  localStorage.setItem(LAYOUT_KEY(uid), JSON.stringify(layout));
}

// Maps size number to Tailwind col-span class (within a 3-column grid)
const sizeClass = (s) => {
  if (s === 3) return "lg:col-span-3";
  if (s === 2) return "lg:col-span-2";
  return "";
};

export default function HomePage({ events, tasks, notes, cursor, onCreate, onOpenDetail, goToTab }) {
  const { user } = useAuth();
  const { getColor } = useTagsCtx();
  const [editMode, setEditMode] = useState(false);
  const [layout, setLayout] = useState(() => loadLayout(user?.id));
  const [dragId, setDragId] = useState(null);

  const now = dayjs();
  const greet = now.hour() < 5 ? "Still up" : now.hour() < 12 ? "Good morning" : now.hour() < 18 ? "Good afternoon" : "Good evening";
  const todayEvents     = events.filter((e) => sameDay(e.start, now)).sort((a, b) => new Date(a.start) - new Date(b.start));
  const upcomingAll     = events.filter((e) => dayjs(e.start).isAfter(now)).sort((a, b) => new Date(a.start) - new Date(b.start));
  const upcoming        = upcomingAll.slice(0, 5);
  const pendingAll      = tasks.filter((t) => !t.completed);
  const pending         = pendingAll.slice(0, 6);
  const recentNotesAll  = notes;
  const recentNotes     = recentNotesAll.slice(0, 4);
  const days            = weekDays(now);

  const commitLayout = (next) => {
    setLayout(next);
    saveLayout(user?.id, next);
  };

  const toggleVisible = (id) =>
    commitLayout(layout.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));

  const resizeWidget = (id, delta) =>
    commitLayout(
      layout.map((w) =>
        w.id === id ? { ...w, size: Math.max(1, Math.min(3, (w.size ?? 1) + delta)) } : w
      )
    );

  const reorder = (fromId, toId) => {
    if (fromId === toId) return;
    const next = [...layout];
    const fromIdx = next.findIndex((w) => w.id === fromId);
    const toIdx   = next.findIndex((w) => w.id === toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commitLayout(next);
  };

  const widgetDefs = useMemo(
    () => ({
      today: {
        title: "Today",
        onGo: () => goToTab("calendar"),
        render: () => (
          <MiniTimeline events={todayEvents} onOpen={(e, ev) => onOpenDetail("event", e, ev)} onCreate={() => onCreate("event", now.hour(9).minute(0))} />
        ),
      },
      tasks: {
        title: "Tasks",
        onGo: () => goToTab("tasks"),
        render: () => (
          <div className="space-y-1">
            {pending.length === 0 && <Empty label="All caught up." />}
            {pending.map((t) => {
              const color = getColor(t);
              return (
                <button
                  key={t.id}
                  onClick={(ev) => onOpenDetail("task", t, ev)}
                  data-testid={`home-task-${t.id}`}
                  className="w-full flex items-start gap-3 py-2 pl-2.5 text-left group rounded-lg hover:bg-ivory-50 transition-colors"
                  style={{ borderLeft: `3px solid ${color}` }}
                >
                  <span
                    className="mt-1 w-4 h-4 rounded-md border-2 shrink-0"
                    style={{ borderColor: color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-clay-700 truncate">{t.title}</div>
                    {t.due && <div className="text-[11px] text-clay-500">{smartDateTime(t.due)}</div>}
                  </div>
                </button>
              );
            })}
            {pendingAll.length > pending.length && (
              <button
                onClick={() => goToTab("tasks")}
                data-testid="home-tasks-more"
                className="w-full text-left text-xs text-clay-500 hover:text-clay-700 pl-2.5 py-1 transition-colors"
              >
                +{pendingAll.length - pending.length} more
              </button>
            )}
            <button
              onClick={() => onCreate("task")}
              data-testid="home-add-task"
              className="w-full mt-2 rounded-xl border-2 border-dashed border-ivory-400 text-clay-500 hover:border-clay-500 hover:text-clay-700 px-3 py-2 text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add task
            </button>
          </div>
        ),
      },
      upcoming: {
        title: "Upcoming",
        onGo: () => goToTab("calendar"),
        render: () => (
          <div className="space-y-3">
            {upcoming.length === 0 && <Empty label="Nothing scheduled." />}
            {upcoming.map((e) => (
              <button
                key={e.id}
                onClick={(ev) => onOpenDetail("event", e, ev)}
                data-testid={`home-upcoming-${e.id}`}
                className="w-full flex items-start gap-3 text-left group"
              >
                <span className="mt-1 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: getColor(e) }} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-clay-700 group-hover:text-clay-800 truncate">{e.title}</div>
                  <div className="text-[11px] text-clay-500">
                    {smartDateTime(e.start)}
                    {" – "}
                    {dayjs(e.end || dayjs(e.start).add(1, "hour")).format("h:mm A")}
                  </div>
                </div>
              </button>
            ))}
            {upcomingAll.length > upcoming.length && (
              <button
                onClick={() => goToTab("calendar")}
                data-testid="home-upcoming-more"
                className="w-full text-left text-xs text-clay-500 hover:text-clay-700 transition-colors"
              >
                +{upcomingAll.length - upcoming.length} more
              </button>
            )}
          </div>
        ),
      },
      notes: {
        title: "Notes",
        onGo: () => goToTab("notes"),
        render: () => (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recentNotes.length === 0 && <Empty label="No notes yet." />}
            {recentNotes.map((n) => (
              <button
                key={n.id}
                onClick={(ev) => onOpenDetail("note", n, ev)}
                data-testid={`home-note-${n.id}`}
                className="relative overflow-hidden bg-ivory-50 border border-ivory-300 rounded-2xl p-4 pl-5 text-left hover:shadow-sm hover:-translate-y-0.5 transition-all"
              >
                <span className="absolute top-0 left-0 h-full w-1.5" style={{ background: getColor(n) }} />
                <div className="font-serif text-lg text-clay-700">{n.title || "Untitled"}</div>
                {n.body && <div className="text-xs text-clay-500 line-clamp-2 mt-1">{n.body}</div>}
              </button>
            ))}
            {recentNotesAll.length > recentNotes.length && (
              <button
                onClick={() => goToTab("notes")}
                data-testid="home-notes-more"
                className="rounded-2xl border-2 border-dashed border-ivory-300 text-clay-500 hover:border-clay-500 hover:text-clay-700 p-4 text-sm flex items-center justify-center transition-colors"
              >
                +{recentNotesAll.length - recentNotes.length} more
              </button>
            )}
          </div>
        ),
      },
      week: {
        title: "This week",
        bare: true,
        render: () => (
          <div className="rounded-3xl border border-ivory-300 bg-white/70 p-5">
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
                      {list.slice(0, 2).map((e) => {
                        const c = getColor(e);
                        return (
                          <button
                            key={e.id}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onOpenDetail("event", e, ev);
                            }}
                            data-testid={`home-week-event-${e.id}`}
                            className="w-full text-left text-[10px] truncate rounded px-1.5 py-0.5 font-medium hover:brightness-95 transition-[filter]"
                            style={{ background: c, color: "#fff" }}
                          >
                            {e.title}
                          </button>
                        );
                      })}
                      {list.length > 2 && (
                        <button
                          onClick={(ev) => {
                            ev.stopPropagation();
                            goToTab("calendar");
                          }}
                          data-testid={`home-week-more-${d.format("YYYY-MM-DD")}`}
                          className="w-full flex items-center gap-1 text-[9px] text-clay-500 hover:text-clay-700 transition-colors"
                        >
                          <span className="flex items-center gap-0.5">
                            {list.slice(2, 6).map((e) => (
                              <span key={e.id} className="w-1 h-1 rounded-full shrink-0" style={{ background: getColor(e) }} />
                            ))}
                          </span>
                          +{list.length - 2}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ),
      },
    }),
    [todayEvents, pending, upcoming, recentNotes, days, events, getColor, goToTab, onCreate, onOpenDetail, now],
  );

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-10 py-10">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-10 flex items-start justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-widest text-clay-500 mb-2">{now.format("dddd, MMMM D")}</div>
            <h1 className="font-serif text-5xl md:text-6xl tracking-tight text-clay-700">
              {greet},<span className="italic text-clay-500"> {user?.name || "friend"}</span>.
            </h1>
            <p className="text-clay-500 mt-3 max-w-xl">
              {todayEvents.length === 0 && pending.length === 0
                ? "A quiet day ahead. A good moment to plan or write something down."
                : `${todayEvents.length} event${todayEvents.length === 1 ? "" : "s"} · ${pending.length} open task${pending.length === 1 ? "" : "s"} on your plate.`}
            </p>
          </div>
          <button
            onClick={() => setEditMode((v) => !v)}
            data-testid="home-edit-layout"
            className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-medium border transition-colors ${
              editMode ? "bg-clay-700 border-clay-700 text-ivory-100" : "border-ivory-300 text-clay-600 hover:border-clay-500 hover:text-clay-700"
            }`}
          >
            {editMode ? <Check className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
            {editMode ? "Done" : "Customize"}
          </button>
        </motion.div>

        {editMode && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 rounded-2xl border border-dashed border-clay-500/50 bg-ivory-50 p-4 text-sm text-clay-600"
          >
            Drag a widget by its handle to reorder, toggle visibility, or resize it with the − / + buttons. Your layout is saved automatically.
          </motion.div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <AnimatePresence initial={false}>
            {layout
              .filter((w) => editMode || w.visible)
              .map(({ id, visible, size = 1 }) => {
                const def = widgetDefs[id];
                if (!def) return null;
                const spanClass = sizeClass(size);

                if (def.bare) {
                  return (
                    <WidgetWrapper
                      key={id}
                      id={id}
                      editMode={editMode}
                      visible={visible}
                      size={size}
                      onToggle={() => toggleVisible(id)}
                      onResize={(delta) => resizeWidget(id, delta)}
                      dragId={dragId}
                      setDragId={setDragId}
                      reorder={reorder}
                      className={spanClass}
                      bare
                    >
                      {def.render()}
                    </WidgetWrapper>
                  );
                }
                return (
                  <WidgetWrapper
                    key={id}
                    id={id}
                    editMode={editMode}
                    visible={visible}
                    size={size}
                    onToggle={() => toggleVisible(id)}
                    onResize={(delta) => resizeWidget(id, delta)}
                    dragId={dragId}
                    setDragId={setDragId}
                    reorder={reorder}
                    className={spanClass}
                  >
                    <Section title={def.title} onGo={!editMode ? def.onGo : undefined} testid={`home-${id}`}>
                      {def.render()}
                    </Section>
                  </WidgetWrapper>
                );
              })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function WidgetWrapper({ id, editMode, visible, size, onToggle, onResize, dragId, setDragId, reorder, className, children, bare }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: visible ? 1 : 0.4, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className={`relative ${className}`}
      draggable={editMode}
      onDragStart={(e) => {
        if (!editMode) return;
        setDragId(id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={(e) => editMode && e.preventDefault()}
      onDrop={(e) => {
        if (!editMode || !dragId) return;
        e.preventDefault();
        reorder(dragId, id);
        setDragId(null);
      }}
      data-testid={`home-widget-${id}`}
    >
      {editMode && (
        <div className={`absolute top-3 right-3 z-10 flex items-center gap-1`}>
          {/* Resize smaller */}
          <button
            onClick={() => onResize(-1)}
            disabled={size <= 1}
            data-testid={`home-widget-shrink-${id}`}
            className="p-1.5 rounded-full bg-white/90 border border-ivory-300 text-clay-500 hover:text-clay-700 transition-colors disabled:opacity-30"
            aria-label="Make widget smaller"
          >
            <Minimize2 className="w-3 h-3" />
          </button>
          {/* Resize larger */}
          <button
            onClick={() => onResize(1)}
            disabled={size >= 3}
            data-testid={`home-widget-grow-${id}`}
            className="p-1.5 rounded-full bg-white/90 border border-ivory-300 text-clay-500 hover:text-clay-700 transition-colors disabled:opacity-30"
            aria-label="Make widget larger"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
          {/* Toggle visibility */}
          <button
            onClick={onToggle}
            data-testid={`home-widget-toggle-${id}`}
            className="p-1.5 rounded-full bg-white/90 border border-ivory-300 text-clay-500 hover:text-clay-700 transition-colors"
            aria-label={visible ? "Hide widget" : "Show widget"}
          >
            {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          {/* Drag handle */}
          <span className="p-1.5 rounded-full bg-white/90 border border-ivory-300 text-clay-500 cursor-grab active:cursor-grabbing" title="Drag to reorder">
            <GripVertical className="w-3.5 h-3.5" />
          </span>
        </div>
      )}
      <div className={editMode ? "pointer-events-none select-none" : ""}>{children}</div>
    </motion.div>
  );
}

function Section({ title, onGo, testid, children }) {
  return (
    <motion.section
      className="rounded-3xl border border-ivory-300 bg-white/70 p-6 h-full"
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

function MiniTimeline({ events, onOpen, onCreate }) {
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
        <TimelineRow key={e.id} e={e} onOpen={onOpen} />
      ))}
    </div>
  );
}

function TimelineRow({ e, onOpen }) {
  const { getColor } = useTagsCtx();
  const color = getColor(e);
  return (
    <button
      onClick={(ev) => onOpen(e, ev)}
      data-testid={`home-event-${e.id}`}
      className="w-full flex items-stretch gap-3 rounded-2xl border border-ivory-300 bg-ivory-50 hover:bg-white transition-colors p-3 text-left"
    >
      <div className="w-1.5 rounded-full shrink-0" style={{ background: color }} />
      <div className="flex-1 min-w-0">
        <div className="font-serif text-lg text-clay-700 truncate">{e.title}</div>
        <div className="text-xs text-clay-500">
          {dayjs(e.start).format("h:mm A")} – {dayjs(e.end || dayjs(e.start).add(1, "hour")).format("h:mm A")}
        </div>
      </div>
    </button>
  );
}
