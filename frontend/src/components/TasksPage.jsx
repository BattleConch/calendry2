import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Repeat, ChevronDown } from "lucide-react";
import { smartDateTime } from "@/lib/dates";
import { useTagsCtx } from "@/lib/tags";
import { summarizeRecurrence } from "@/lib/recurrence";

export default function TasksPage({ items, onCreate, onEdit, onOpenDetail, onToggle }) {
  const { tags, getTag, getColor } = useTagsCtx();
  const [selectedTags, setSelectedTags] = useState([]); // [] = all; may contain "none" and/or tag ids
  const [completedOpen, setCompletedOpen] = useState(false);
  const toggleTagFilter = (id) => {
    if (id === "all") { setSelectedTags([]); return; }
    setSelectedTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const tagOk = (t) => {
    const tag = getTag(t);
    return selectedTags.length === 0 ? true : tag ? selectedTags.includes(tag.id) : selectedTags.includes("none");
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pending = useMemo(() => items.filter((t) => !t.completed && tagOk(t)), [items, selectedTags, getTag]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const completed = useMemo(() => items.filter((t) => t.completed && tagOk(t)), [items, selectedTags, getTag]);

  return (
    <div className="flex-1 overflow-y-auto p-10 max-w-4xl mx-auto w-full">
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="text-xs uppercase tracking-widest text-clay-500 mb-2">All tasks</div>
          <h1 className="font-serif text-5xl tracking-tight text-clay-700">Tasks</h1>
          <p className="text-clay-500 mt-2 text-sm">
            {pending.length} open · {completed.length} done
          </p>
        </div>
        <button
          onClick={onCreate}
          data-testid="tasks-new-button"
          className="rounded-full bg-clay-700 text-ivory-100 px-5 py-2.5 hover:bg-clay-800 transition-colors flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> New task
        </button>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap items-center">
        <span className="text-xs uppercase tracking-widest text-clay-500 mr-1">Tag</span>
        <TagFilterChip active={selectedTags.length === 0} onClick={() => toggleTagFilter("all")} label="All" testid="tasks-tag-all" />
        <TagFilterChip active={selectedTags.includes("none")} onClick={() => toggleTagFilter("none")} label="None" testid="tasks-tag-none" />
        {tags.map((t) => (
          <TagFilterChip
            key={t.id}
            active={selectedTags.includes(t.id)}
            color={t.color}
            onClick={() => toggleTagFilter(t.id)}
            label={t.label}
            testid={`tasks-tag-${t.id}`}
          />
        ))}
      </div>

      <motion.ul layout className="divide-y divide-ivory-300 border-t border-b border-ivory-300">
        <AnimatePresence initial={false}>
          {pending.map((t) => (
            <TaskRow key={t.id} t={t} getColor={getColor} getTag={getTag} onToggle={onToggle} onOpenDetail={onOpenDetail} onEdit={onEdit} />
          ))}
        </AnimatePresence>
      </motion.ul>

      {pending.length === 0 && completed.length === 0 && (
        <div className="text-center text-clay-400 italic py-16">Nothing here yet.</div>
      )}
      {pending.length === 0 && completed.length > 0 && (
        <div className="text-center text-clay-400 italic py-10">All caught up.</div>
      )}

      {completed.length > 0 && (
        <div className="mt-6 rounded-2xl border border-ivory-300 overflow-hidden">
          <button
            type="button"
            onClick={() => setCompletedOpen((v) => !v)}
            data-testid="tasks-completed-toggle"
            className="w-full flex items-center justify-between px-5 py-3.5 bg-ivory-100 hover:bg-ivory-200 transition-colors text-sm font-medium text-clay-700"
          >
            <span>Completed ({completed.length})</span>
            <motion.span animate={{ rotate: completedOpen ? 180 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}>
              <ChevronDown className="w-4 h-4" />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {completedOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <ul className="divide-y divide-ivory-300 bg-white">
                  {completed.map((t) => (
                    <TaskRow key={t.id} t={t} getColor={getColor} getTag={getTag} onToggle={onToggle} onOpenDetail={onOpenDetail} onEdit={onEdit} />
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

function TaskRow({ t, getColor, getTag, onToggle, onOpenDetail, onEdit }) {
  const color = getColor(t);
  const tag = getTag(t);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.25 }}
      className="py-4 flex items-center gap-4 group pl-3"
      data-testid={`tasks-row-${t.id}`}
      style={{ borderLeft: `4px solid ${tag ? color : "transparent"}` }}
    >
      <button
        onClick={() => onToggle(t.id)}
        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all shrink-0 ${
          t.completed
            ? "bg-olive-500 border-olive-500"
            : "border-ivory-400 group-hover:border-olive-500"
        }`}
        data-testid={`tasks-toggle-${t.id}`}
      >
        {t.completed && (
          <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 111.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </button>
      <button
        onClick={(ev) => (onOpenDetail ? onOpenDetail("task", t, ev) : onEdit(t))}
        className={`flex-1 text-left transition-all min-w-0 ${
          t.completed ? "line-through text-clay-400" : "text-clay-700"
        }`}
      >
        <div className="font-medium inline-flex items-center gap-1.5">
          {t.title}
          {t._isRecurring && (
            <span title={summarizeRecurrence(t.recurrence)} data-testid={`tasks-row-recurring-icon-${t.id}`}>
              <Repeat className="w-3.5 h-3.5 shrink-0 opacity-70" />
            </span>
          )}
          {Array.isArray(t.links) && t.links.length > 0 && (
            <span className="text-[11px] text-clay-400">🔗{t.links.length > 1 ? ` ${t.links.length}` : ""}</span>
          )}
        </div>
        {t.due && (
          <div className="text-xs text-clay-500 mt-0.5">
            {smartDateTime(t.due)}
          </div>
        )}
      </button>
      {tag && (
        <span
          className="text-xs px-2.5 py-0.5 rounded-full font-medium shrink-0"
          style={{ background: color + "1F", color, borderLeft: `2px solid ${color}` }}
        >
          {tag.label}
        </span>
      )}
      <span
        className={`text-[10px] uppercase tracking-widest shrink-0 ${
          t.priority === "high" ? "text-[#A35C65]" : t.priority === "low" ? "text-clay-400" : "text-clay-500"
        }`}
      >
        {t.priority}
      </span>
    </motion.li>
  );
}

function TagFilterChip({ active, onClick, label, color, testid }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testid}
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-all border ${
        active ? "bg-white text-clay-700" : "border-ivory-300 text-clay-600 hover:border-clay-500"
      }`}
      style={active && color ? { borderColor: color, color, background: color + "12" } : active ? { borderColor: "var(--clay-700)" } : undefined}
    >
      {color && <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />}
      {label}
    </button>
  );
}
