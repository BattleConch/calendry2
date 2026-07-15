import React, { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { smartDate } from "@/lib/dates";
import { useTagsCtx } from "@/lib/tags";

export default function NotesPage({ notes, onCreate, onEdit, onOpenDetail }) {
  const { tags, getTag, getColor } = useTagsCtx();
  const [selectedTags, setSelectedTags] = useState([]); // [] = all; may contain "none" and/or tag ids
  const toggleTagFilter = (id) => {
    if (id === "all") { setSelectedTags([]); return; }
    setSelectedTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const list = useMemo(() => notes.items.filter((n) => {
    const t = getTag(n);
    return selectedTags.length === 0 ? true : t ? selectedTags.includes(t.id) : selectedTags.includes("none");
  }), [notes.items, selectedTags, getTag]);
  return (
    <div className="flex-1 overflow-y-auto p-10 max-w-6xl mx-auto w-full">
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="text-xs uppercase tracking-widest text-clay-500 mb-2">All notes</div>
          <h1 className="font-serif text-5xl tracking-tight text-clay-700">Notes</h1>
          <p className="text-clay-500 mt-2 text-sm">{notes.items.length} note{notes.items.length === 1 ? "" : "s"}</p>
        </div>
        <button
          onClick={onCreate}
          data-testid="notes-new-button"
          className="rounded-full bg-clay-700 text-ivory-100 px-5 py-2.5 hover:bg-clay-800 transition-colors flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> New note
        </button>
      </div>

      {notes.items.length === 0 ? (
        <div className="text-center text-clay-400 italic py-16">No notes yet. Jot something down.</div>
      ) : (
        <>
        <div className="flex gap-2 mb-6 flex-wrap items-center">
          <span className="text-xs uppercase tracking-widest text-clay-500 mr-1">Tag</span>
          {[
            { id: "all", label: "All", color: null },
            { id: "none", label: "None", color: null },
            ...tags,
          ].map((t) => {
            const active = t.id === "all" ? selectedTags.length === 0 : selectedTags.includes(t.id);
            return (
              <button
                key={t.id}
                onClick={() => toggleTagFilter(t.id)}
                data-testid={`notes-tag-${t.id}`}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-all border ${
                  active ? "bg-white text-clay-700" : "border-ivory-300 text-clay-600 hover:border-clay-500"
                }`}
                style={active && t.color ? { borderColor: t.color, color: t.color, background: t.color + "12" } : active ? { borderColor: "var(--clay-700)" } : undefined}
              >
                {t.color && <span className="w-1.5 h-1.5 rounded-full" style={{ background: t.color }} />}
                {t.label}
              </button>
            );
          })}
        </div>
        {list.length === 0 ? (
          <div className="text-center text-clay-400 italic py-16">No notes match this tag.</div>
        ) : (
        <motion.div
          variants={{ show: { transition: { staggerChildren: 0.04 } } }}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {list.map((n) => {
            const color = getColor(n);
            const tag = getTag(n);
            return (
              <motion.button
                key={n.id}
                variants={{
                  hidden: { opacity: 0, y: 10 },
                  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
                }}
                whileHover={{ y: -2 }}
                onClick={(ev) => onOpenDetail ? onOpenDetail("note", n, ev) : onEdit(n)}
                data-testid={`note-card-${n.id}`}
                className="text-left bg-white border border-ivory-300 rounded-2xl p-5 pl-6 shadow-[0_1px_0_rgba(74,63,53,0.03),0_10px_30px_-20px_rgba(74,63,53,0.25)] hover:shadow-[0_1px_0_rgba(74,63,53,0.05),0_16px_36px_-20px_rgba(74,63,53,0.3)] transition-all relative overflow-hidden"
              >
                <span
                  className="absolute top-0 left-0 h-full w-1.5"
                  style={{ background: color }}
                />
                <div className="font-serif text-xl text-clay-700 mb-1">{n.title || "Untitled"}</div>
                {Array.isArray(n.images) && n.images.length > 0 && (
                  <div className="flex gap-1.5 mb-2 -mt-1">
                    {n.images.slice(0, 3).map((src, i) => (
                      <img key={i} src={src} alt="" className="w-12 h-12 object-cover rounded-lg border border-ivory-300" />
                    ))}
                    {n.images.length > 3 && (
                      <div className="w-12 h-12 rounded-lg border border-ivory-300 bg-ivory-100 flex items-center justify-center text-[11px] text-clay-500">
                        +{n.images.length - 3}
                      </div>
                    )}
                  </div>
                )}
                {n.body && <div className="text-sm text-clay-500 line-clamp-4 whitespace-pre-line">{n.body}</div>}
                <div className="flex items-center justify-between mt-4">
                  <div className="text-[11px] uppercase tracking-widest text-clay-400">
                    {smartDate(n.createdAt, "MMM D, YYYY")}
                  </div>
                  {tag && (
                    <span
                      className="text-[10px] px-2 py-0.5 rounded-full font-medium"
                      style={{ background: color + "1F", color, borderLeft: `2px solid ${color}` }}
                    >
                      {tag.label}
                    </span>
                  )}
                </div>
              </motion.button>
            );
          })}
        </motion.div>
        )}
        </>
      )}
    </div>
  );
}
