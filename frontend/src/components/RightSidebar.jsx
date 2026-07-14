import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, ChevronRight, Repeat } from "lucide-react";
import { dayjs, smartDateTime } from "@/lib/dates";
import { useTagsCtx } from "@/lib/tags";
import { summarizeRecurrence } from "@/lib/recurrence";

const FILTERS = [
  { id: "pending", label: "Pending" },
  { id: "completed", label: "Completed" },
  { id: "all", label: "All" },
];

export default function RightSidebar({ tasks, notes, onAddTask, onAddNote, open = true, onToggle, onOpenDetail, onToggleTask }) {
  const [tab, setTab] = useState("tasks");
  const [filter, setFilter] = useState("pending");

  return (
    <motion.aside
      initial={false}
      animate={{ width: open ? 320 : 48 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="shrink-0 border-l border-ivory-300 bg-ivory-100 flex flex-col overflow-hidden relative"
      data-testid="right-sidebar"
    >
      <div className="flex items-center gap-5 border-b border-ivory-300 pb-2 relative px-5 pt-5">
        {open && ["tasks", "notes"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            data-testid={`right-tab-${t}`}
            className={`relative pb-2 text-sm font-medium capitalize transition-colors ${
              tab === t ? "text-clay-700" : "text-clay-500 hover:text-clay-700"
            }`}
          >
            {t}
            {tab === t && (
              <motion.span
                layoutId="right-tab-underline"
                className="absolute -bottom-[1px] left-0 right-0 h-[2px] bg-clay-700 rounded-full"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
              />
            )}
          </button>
        ))}
        <button
          onClick={onToggle}
          data-testid="right-collapse"
          className="ml-auto w-9 h-9 mb-1 rounded-xl border border-ivory-300 bg-white text-clay-600 hover:text-clay-800 hover:bg-ivory-50 transition-all active:scale-95 flex items-center justify-center shadow-[0_1px_0_rgba(74,63,53,0.04)]"
          aria-label={open ? "Collapse" : "Expand"}
        >
          <motion.span animate={{ rotate: open ? 0 : 180 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}>
            <ChevronRight className="w-4 h-4" />
          </motion.span>
        </button>
      </div>

      {open && (
      <div className="flex-1 flex flex-col overflow-hidden px-5 pb-5 pt-4 gap-4">
      <AnimatePresence mode="wait">
        {tab === "tasks" ? (
          <motion.div
            key="tasks"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="flex-1 flex flex-col overflow-hidden"
          >
            <div className="text-xs text-olive-600 font-medium">
              {tasks.items.filter((x) => !x.completed).length === 0 ? "All done!" : `${tasks.items.filter((x) => !x.completed).length} pending`}
            </div>

            <div className="flex gap-1 mt-3">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  data-testid={`filter-${f.id}`}
                  className={`px-3 py-1 rounded-full text-xs transition-colors ${
                    filter === f.id
                      ? "bg-white border border-ivory-300 text-clay-700"
                      : "text-clay-500 hover:text-clay-700"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              onClick={onAddTask}
              data-testid="right-add-task"
              className="mt-4 rounded-2xl border-2 border-dashed border-ivory-400 text-clay-500 hover:border-clay-500 hover:text-clay-700 px-4 py-3 text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add task
            </button>

            <div className="mt-4 flex-1 overflow-y-auto space-y-1">
              {tasks.items
                .filter((t) => (filter === "all" ? true : filter === "pending" ? !t.completed : t.completed))
                .sort((a, b) => Number(!!a.completed) - Number(!!b.completed))
                .map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    onToggle={() => onToggleTask?.(t.id)}
                    onOpen={(ev) => onOpenDetail?.("task", t, ev)}
                  />
                ))}
              {tasks.items.filter((t) => (filter === "all" ? true : filter === "pending" ? !t.completed : t.completed)).length === 0 && (
                <div className="text-center text-xs text-clay-400 py-8 italic">
                  {filter === "pending" ? "No pending tasks" : filter === "completed" ? "Nothing completed yet" : "No tasks"}
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="notes"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="flex-1 flex flex-col overflow-hidden"
          >
            <button
              onClick={onAddNote}
              data-testid="right-add-note"
              className="mt-1 rounded-2xl border-2 border-dashed border-ivory-400 text-clay-500 hover:border-clay-500 hover:text-clay-700 px-4 py-3 text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add note
            </button>
            <div className="mt-4 flex-1 overflow-y-auto space-y-2">
              {notes.items.slice(0, 30).map((n) => (
                <NoteRow key={n.id} note={n} onOpen={(ev) => onOpenDetail?.("note", n, ev)} />
              ))}
              {notes.items.length === 0 && (
                <div className="text-center text-xs text-clay-400 py-8 italic">No notes yet</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
      )}
    </motion.aside>
  );
}

function TaskRow({ task, onToggle, onOpen }) {
  const { getColor } = useTagsCtx();
  const color = getColor(task);
  return (
    <motion.div
      layout
      className="flex items-stretch gap-3 py-2 group relative rounded-lg pl-2 -ml-2 hover:bg-white/60 transition-colors cursor-pointer"
      data-testid={`task-row-${task.id}`}
      onClick={onOpen}
      style={{ borderLeft: `3px solid ${color}` }}
    >
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        data-testid={`task-toggle-${task.id}`}
        className={`mt-0.5 w-4 h-4 rounded-md border-2 flex items-center justify-center transition-all shrink-0
          ${task.completed ? "bg-olive-500 border-olive-500" : "border-ivory-400 group-hover:border-olive-500"}`}
      >
        {task.completed && (
          <motion.svg
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="w-3 h-3 text-white"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 111.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z"
              clipRule="evenodd"
            />
          </motion.svg>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <div className={`text-sm transition-all inline-flex items-center gap-1.5 ${task.completed ? "line-through text-clay-400" : "text-clay-700"}`}>
          {task.title}
          {task._isRecurring && (
            <span title={summarizeRecurrence(task.recurrence)} data-testid={`task-row-recurring-icon-${task.id}`}>
              <Repeat className="w-3 h-3 shrink-0 opacity-70" />
            </span>
          )}
        </div>
        {task.due && (
          <div className="text-[11px] text-clay-500 mt-0.5">
            {smartDateTime(task.due, { dateFmt: "MMM D" })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function NoteRow({ note, onOpen }) {
  const { getColor } = useTagsCtx();
  const color = getColor(note);
  return (
    <div
      onClick={onOpen}
      data-testid={`note-row-${note.id}`}
      className="p-3 rounded-2xl border border-ivory-300 bg-white/60 hover:bg-white transition-colors cursor-pointer relative overflow-hidden pl-4"
    >
      <span className="absolute top-0 left-0 h-full w-1" style={{ background: color }} />
      <div className="text-sm font-medium text-clay-700 truncate">{note.title || "Untitled"}</div>
      {note.body && <div className="text-xs text-clay-500 line-clamp-2 mt-1 break-words whitespace-pre-line">{note.body}</div>}
    </div>
  );
}
