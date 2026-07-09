import React, { useMemo, useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/lib/auth";
import { useCollection } from "@/lib/store";
import { dayjs } from "@/lib/dates";
import TopBar from "@/components/TopBar";
import LeftSidebar from "@/components/LeftSidebar";
import RightSidebar from "@/components/RightSidebar";
import { DayView, WeekView, MonthView } from "@/components/CalendarViews";
import { EventModal, TaskModal, NoteModal } from "@/components/ItemModals";
import ItemDetailPopover from "@/components/ItemDetailPopover";
import TasksPage from "@/components/TasksPage";
import NotesPage from "@/components/NotesPage";
import HomePage from "@/components/HomePage";
import TagsPage from "@/components/TagsPage";
import SettingsModal, { loadSettings, saveSettings } from "@/components/SettingsModal";
import { api } from "@/lib/api";

export default function CalendarApp() {
  const { user } = useAuth();
  const uid = user?.id;

  const events = useCollection(uid, "events");
  const tasks = useCollection(uid, "tasks");
  const notes = useCollection(uid, "notes");

  const [settings, setSettings] = useState(() => loadSettings(uid));
  const [showSettings, setShowSettings] = useState(false);
  const [tab, setTab] = useState(settings.defaultTab || "home"); // home | calendar | tasks | notes | tags
  const [view, setView] = useState(settings.defaultView || "week"); // day | week | month
  const [cursor, setCursor] = useState(() => dayjs()); // current date focus
  const [rightOpen, setRightOpen] = useState(true);

  useEffect(() => {
    setSettings(loadSettings(uid));
  }, [uid]);
  const updateSettings = (s) => { setSettings(s); saveSettings(uid, s); };

  // Google Calendar two-way sync: push local events Google hasn't seen yet
  // (no googleEventId), pull anything new from Google, merge both into the
  // local events store. See backend/server.py's /integrations endpoints.
  const syncGoogleCalendar = useCallback(async () => {
    const { data } = await api.post("/integrations/google-calendar/sync", {
      events: events.items.map((e) => ({
        id: e.id,
        title: e.title,
        start: e.start,
        end: e.end,
        description: e.description || "",
        googleEventId: e.googleEventId || null,
      })),
    });
    events.setItems((prev) => {
      let next = prev;
      if (data.pushed?.length) {
        const map = Object.fromEntries(data.pushed.map((p) => [p.localId, p.googleEventId]));
        next = next.map((e) => (map[e.id] ? { ...e, googleEventId: map[e.id] } : e));
      }
      if (data.pulled?.length) {
        const known = new Set(next.map((e) => e.googleEventId).filter(Boolean));
        const additions = data.pulled
          .filter((p) => !known.has(p.googleEventId))
          .map((p) => ({
            id: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
            title: p.title,
            start: p.start,
            end: p.end,
            description: p.description,
            googleEventId: p.googleEventId,
          }));
        next = [...additions, ...next];
      }
      return next;
    });
    return data;
  }, [events]);

  // Modal state (create / edit forms)
  const [modal, setModal] = useState(null); // { kind: 'event'|'task'|'note', data?: item, date?: dayjs, endDate? }
  const [direction, setDirection] = useState(0);

  // Detail popover state — the "click item -> quick view -> edit/delete" flow
  const [detail, setDetail] = useState(null); // { kind, item, anchorRect }

  const openCreate = useCallback(
    (kind, date, endDate) => setModal({ kind, data: null, date: date || cursor, endDate }),
    [cursor],
  );
  const openEdit = useCallback((kind, data) => setModal({ kind, data }), []);
  const closeModal = () => setModal(null);

  const getAnchorRect = (evt) => {
    if (evt?.currentTarget?.getBoundingClientRect) return evt.currentTarget.getBoundingClientRect();
    const x = evt?.clientX ?? window.innerWidth / 2;
    const y = evt?.clientY ?? window.innerHeight / 2;
    return { top: y, left: x, right: x, bottom: y, width: 0, height: 0 };
  };

  const openDetail = useCallback((kind, item, evt) => {
    setDetail({ kind, item, anchorRect: getAnchorRect(evt) });
  }, []);
  const closeDetail = () => setDetail(null);

  const collectionFor = (kind) => (kind === "event" ? events : kind === "task" ? tasks : notes);

  const title = useMemo(() => {
    if (tab === "home" || tab === "tags") return dayjs().format("dddd, MMMM D");
    if (view === "month" || tab !== "calendar") return cursor.format("MMMM YYYY");
    if (view === "week") return cursor.format("MMMM YYYY");
    return cursor.format("dddd, MMMM D");
  }, [cursor, view, tab]);

  const goPrev = () => {
    setDirection(-1);
    if (tab !== "calendar" || view === "month") setCursor((c) => c.subtract(1, "month"));
    else if (view === "week") setCursor((c) => c.subtract(1, "week"));
    else setCursor((c) => c.subtract(1, "day"));
  };
  const goNext = () => {
    setDirection(1);
    if (tab !== "calendar" || view === "month") setCursor((c) => c.add(1, "month"));
    else if (view === "week") setCursor((c) => c.add(1, "week"));
    else setCursor((c) => c.add(1, "day"));
  };
  const goToday = () => { setDirection(0); setCursor(dayjs()); };

  // Drag-to-reschedule handlers (Day/Week hourly grid)
  const moveEvent = useCallback((id, startIso, endIso) => {
    events.update(id, { start: startIso, end: endIso });
  }, [events]);
  const moveTask = useCallback((id, dueIso) => {
    tasks.update(id, { due: dueIso });
  }, [tasks]);

  // Drag-and-drop between days (Month view + all-day rows) — preserves time-of-day.
  const moveToDay = useCallback((kind, id, day) => {
    if (kind === "event") {
      const e = events.items.find((x) => x.id === id);
      if (!e) return;
      const start = dayjs(e.start);
      const end = e.end ? dayjs(e.end) : start.add(1, "hour");
      const duration = end.diff(start, "minute");
      const newStart = day.hour(start.hour()).minute(start.minute()).second(0);
      events.update(id, { start: newStart.toISOString(), end: newStart.add(duration, "minute").toISOString() });
    } else if (kind === "task") {
      const t = tasks.items.find((x) => x.id === id);
      if (!t) return;
      const due = t.due ? dayjs(t.due) : day;
      const newDue = day.hour(due.hour()).minute(due.minute()).second(0);
      tasks.update(id, { due: newDue.toISOString() });
    }
  }, [events, tasks]);

  return (
    <div className="h-screen w-full flex flex-col bg-ivory-100 text-clay-700 overflow-hidden">
      <TopBar
        title={title}
        tab={tab}
        setTab={setTab}
        view={view}
        setView={setView}
        onPrev={goPrev}
        onNext={goNext}
        rightOpen={rightOpen}
        toggleRight={() => setRightOpen((v) => !v)}
        onOpenSettings={() => setShowSettings(true)}
      />

      <div className="flex-1 flex overflow-hidden">
        <LeftSidebar
          cursor={cursor}
          setCursor={setCursor}
          openCreate={openCreate}
          events={events.items}
          tasks={tasks.items}
          view={view}
          onOpenDetail={openDetail}
        />

        <main className="flex-1 flex flex-col overflow-hidden bg-white relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab + "-" + view}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="flex-1 flex flex-col overflow-hidden"
            >
              {tab === "home" && (
                <HomePage
                  events={events.items}
                  tasks={tasks.items}
                  notes={notes.items}
                  cursor={cursor}
                  onCreate={(kind, d) => openCreate(kind, d)}
                  onOpenDetail={openDetail}
                  goToTab={(t) => setTab(t)}
                />
              )}
              {tab === "calendar" && view === "day" && (
                <DayView
                  cursor={cursor}
                  events={events.items}
                  tasks={tasks.items}
                  onCreate={(d, endD) => openCreate("event", d, endD)}
                  onEdit={openDetail.bind(null, "event")}
                  onEditTask={openDetail.bind(null, "task")}
                  onMoveEvent={moveEvent}
                  onMoveTask={moveTask}
                  onMoveToDay={moveToDay}
                  onToday={goToday}
                  direction={direction}
                />
              )}
              {tab === "calendar" && view === "week" && (
                <WeekView
                  cursor={cursor}
                  events={events.items}
                  tasks={tasks.items}
                  onCreate={(d, endD) => openCreate("event", d, endD)}
                  onEdit={openDetail.bind(null, "event")}
                  onEditTask={openDetail.bind(null, "task")}
                  onMoveEvent={moveEvent}
                  onMoveTask={moveTask}
                  onMoveToDay={moveToDay}
                  onToday={goToday}
                  direction={direction}
                />
              )}
              {tab === "calendar" && view === "month" && (
                <MonthView
                  cursor={cursor}
                  events={events.items}
                  tasks={tasks.items}
                  onCreate={(d) => openCreate("event", d)}
                  onEdit={openDetail.bind(null, "event")}
                  onEditTask={openDetail.bind(null, "task")}
                  onMoveToDay={moveToDay}
                  onSelectDay={(d) => setCursor(d)}
                  onToday={goToday}
                  direction={direction}
                />
              )}
              {tab === "tasks" && (
                <TasksPage tasks={tasks} onCreate={() => openCreate("task")} onOpenDetail={openDetail} />
              )}
              {tab === "notes" && (
                <NotesPage notes={notes} onCreate={() => openCreate("note")} onOpenDetail={openDetail} />
              )}
              {tab === "tags" && <TagsPage />}
            </motion.div>
          </AnimatePresence>
        </main>

        <RightSidebar
          tasks={tasks}
          notes={notes}
          onAddTask={() => openCreate("task")}
          onAddNote={() => openCreate("note")}
          open={rightOpen}
          onToggle={() => setRightOpen((v) => !v)}
          onOpenDetail={openDetail}
        />
      </div>

      <ItemDetailPopover
        open={!!detail}
        kind={detail?.kind}
        item={detail?.item}
        anchorRect={detail?.anchorRect}
        onClose={closeDetail}
        onEdit={() => {
          const { kind, item } = detail;
          closeDetail();
          openEdit(kind, item);
        }}
        onDelete={() => {
          const { kind, item } = detail;
          collectionFor(kind).remove(item.id);
          closeDetail();
        }}
        onToggleComplete={() => {
          const { item } = detail;
          tasks.update(item.id, { completed: !item.completed });
          setDetail((d) => (d ? { ...d, item: { ...d.item, completed: !d.item.completed } } : d));
        }}
      />

      <AnimatePresence>
        {showSettings && (
          <SettingsModal
            settings={settings}
            onChange={updateSettings}
            onClose={() => setShowSettings(false)}
            onSyncGoogleCalendar={syncGoogleCalendar}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {modal?.kind === "event" && (
          <EventModal
            initial={modal.data}
            date={modal.date}
            endDate={modal.endDate}
            onClose={closeModal}
            onSave={(payload) => {
              if (modal.data) events.update(modal.data.id, payload);
              else events.add(payload);
              closeModal();
            }}
            onDelete={
              modal.data
                ? () => {
                    events.remove(modal.data.id);
                    closeModal();
                  }
                : undefined
            }
          />
        )}
        {modal?.kind === "task" && (
          <TaskModal
            initial={modal.data}
            date={modal.date}
            onClose={closeModal}
            onSave={(payload) => {
              if (modal.data) tasks.update(modal.data.id, payload);
              else tasks.add(payload);
              closeModal();
            }}
            onDelete={
              modal.data
                ? () => {
                    tasks.remove(modal.data.id);
                    closeModal();
                  }
                : undefined
            }
          />
        )}
        {modal?.kind === "note" && (
          <NoteModal
            initial={modal.data}
            onClose={closeModal}
            onSave={(payload) => {
              if (modal.data) notes.update(modal.data.id, payload);
              else notes.add(payload);
              closeModal();
            }}
            onDelete={
              modal.data
                ? () => {
                    notes.remove(modal.data.id);
                    closeModal();
                  }
                : undefined
            }
          />
        )}
      </AnimatePresence>
    </div>
  );
}
