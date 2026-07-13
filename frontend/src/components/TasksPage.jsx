import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Repeat } from "lucide-react";
import { dayjs } from "@/lib/dates";
import { useTagsCtx } from "@/lib/tags";
import { summarizeRecurrence } from "@/lib/recurrence";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "completed", label: "Completed" },
];

export default function TasksPage({ items, onCreate, onEdit, onOpenDetail, onToggle }) {
  const { tags, getTag, getColor } = useTagsCtx();
  const [filter, setFilter] = useState("all");
  const [selectedTags, setSelectedTags] = useState([]); // [] = all; may contain "none" and/or tag ids
  const toggleTagFilter = (id) => {
    if (id === "all") { setSelectedTags([]); return; }
    setSelectedTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const list = useMemo(() => items.filter((t) => {
    const statusOk = filter === "all" ? true : filter === "pending" ? !t.completed : t.completed;
    const tag = getTag(t);
    const tagOk = selectedTags.length === 0 ? true : tag ? selectedTags.includes(tag.id) : selectedTags.includes("none");
    return statusOk && tagOk;
  }), [items, filter, selectedTags, getTag]);

  return (
    <div className="flex-1 overflow-y-auto p-10 max-w-4xl mx-auto w-full">
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="text-xs uppercase tracking-widest text-clay-500 mb-2">All tasks</div>
          <h1 className="font-serif text-5xl tracking-tight text-clay-700">Tasks</h1>
          <p className="text-clay-500 mt-2 text-sm">
            {items.filter((t) => !t.completed).length} open · {items.filter((t) => t.completed).length} done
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

      <div className="flex gap-2 mb-3 flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            data-testid={`tasks-filter-${f.id}`}
            className={`px-4 py-1.5 rounded-full text-sm transition-colors border ${
              filter === f.id
                ? "bg-white border-clay-700 text-clay-700"
                : "border-ivory-300 text-clay-500 hover:text-clay-700"
            }`}
          >
            {f.label}
          </button>
        ))}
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
          {list.map((t) => {
            const color = getColor(t);
            const tag = getTag(t);
            return (
              <motion.li
                key={t.id}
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
                  className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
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
                  className={`flex-1 text-left transition-all ${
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
                  </div>
                  {t.due && (
                    <div className="text-xs text-clay-500 mt-0.5">
                      {dayjs(t.due).format("ddd, MMM D · h:mm A")}
                    </div>
                  )}
                </button>
                {tag && (
                  <span
                    className="text-xs px-2.5 py-0.5 rounded-full font-medium"
                    style={{ background: color + "1F", color, borderLeft: `2px solid ${color}` }}
                  >
                    {tag.label}
                  </span>
                )}
                <span
                  className={`text-[10px] uppercase tracking-widest ${
                    t.priority === "high" ? "text-[#A35C65]" : t.priority === "low" ? "text-clay-400" : "text-clay-500"
                  }`}
                >
                  {t.priority}
                </span>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </motion.ul>

      {list.length === 0 && (
        <div className="text-center text-clay-400 italic py-16">Nothing here yet.</div>
      )}
    </div>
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
