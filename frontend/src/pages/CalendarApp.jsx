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
import TasksPage from "@/components/TasksPage";
import NotesPage from "@/components/NotesPage";
import HomePage from "@/components/HomePage";
import SettingsModal, { loadSettings, saveSettings } from "@/components/SettingsModal";

export default function CalendarApp() {
  const { user } = useAuth();
  const uid = user?.id;

  const events = useCollection(uid, "events");
  const tasks = useCollection(uid, "tasks");
  const notes = useCollection(uid, "notes");

  const [settings, setSettings] = useState(() => loadSettings(uid));
  const [showSettings, setShowSettings] = useState(false);
  const [tab, setTab] = useState(settings.defaultTab || "home"); // home | calendar | tasks | notes
  const [view, setView] = useState(settings.defaultView || "week"); // day | week | month
  const [cursor, setCursor] = useState(() => dayjs()); // current date focus
  const [rightOpen, setRightOpen] = useState(true);

  useEffect(() => {
    setSettings(loadSettings(uid));
  }, [uid]);
  const updateSettings = (s) => { setSettings(s); saveSettings(uid, s); };

  // Modal state
  const [modal, setModal] = useState(null); // { kind: 'event'|'task'|'note', data?: item, date?: dayjs, endDate? }
  const [direction, setDirection] = useState(0);

  const openCreate = useCallback(
    (kind, date, endDate) => setModal({ kind, data: null, date: date || cursor, endDate }),
    [cursor],
  );
  const openEdit = useCallback((kind, data) => setModal({ kind, data }), []);
  const closeModal = () => setModal(null);

  const title = useMemo(() => {
    if (tab === "home") return dayjs().format("dddd, MMMM D");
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
        {tab !== "home" && false && (
          <LeftSidebar
            cursor={cursor}
            setCursor={setCursor}
            openCreate={openCreate}
            events={events.items}
            tasks={tasks.items}
            view={view}
          />
        )}
        <LeftSidebar
          cursor={cursor}
          setCursor={setCursor}
          openCreate={openCreate}
          events={events.items}
          tasks={tasks.items}
          view={view}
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
                  onEditEvent={(e) => openEdit("event", e)}
                  onEditTask={(t) => openEdit("task", t)}
                  onEditNote={(n) => openEdit("note", n)}
                  goToTab={(t) => setTab(t)}
                />
              )}
              {tab === "calendar" && view === "day" && (
                <DayView
                  cursor={cursor}
                  events={events.items}
                  tasks={tasks.items}
                  onCreate={(d, endD) => openCreate("event", d, endD)}
                  onEdit={(e) => openEdit("event", e)}
                  onEditTask={(t) => openEdit("task", t)}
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
                  onEdit={(e) => openEdit("event", e)}
                  onEditTask={(t) => openEdit("task", t)}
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
                  onEdit={(e) => openEdit("event", e)}
                  onEditTask={(t) => openEdit("task", t)}
                  onSelectDay={(d) => setCursor(d)}
                  onToday={goToday}
                  direction={direction}
                />
              )}
              {tab === "tasks" && (
                <TasksPage tasks={tasks} onCreate={() => openCreate("task")} onEdit={(t) => openEdit("task", t)} />
              )}
              {tab === "notes" && (
                <NotesPage notes={notes} onCreate={() => openCreate("note")} onEdit={(n) => openEdit("note", n)} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <RightSidebar tasks={tasks} notes={notes} onAddTask={() => openCreate("task")} onAddNote={() => openCreate("note")} open={rightOpen} onToggle={() => setRightOpen((v) => !v)} />
      </div>

      <AnimatePresence>
        {showSettings && (
          <SettingsModal settings={settings} onChange={updateSettings} onClose={() => setShowSettings(false)} />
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
