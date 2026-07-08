import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { useTagsCtx, TAG_PALETTE } from "@/lib/tags";
import { useAuth } from "@/lib/auth";
import { useCollection } from "@/lib/store";

// Dedicated tag-management page, reachable via the "My Tags" navbar button.
// Lets the user create, rename, recolor and delete tags. Since events, tasks
// and notes resolve tag color/label live (via tagId), edits here propagate
// to every item using that tag immediately.
export default function TagsPage() {
  const { tags, addTag, updateTag, removeTag, countUsage } = useTagsCtx();
  const { user } = useAuth();
  const events = useCollection(user?.id, "events");
  const tasks = useCollection(user?.id, "tasks");
  const notes = useCollection(user?.id, "notes");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const usage = useMemo(() => {
    const map = {};
    tags.forEach((t) => {
      map[t.id] = countUsage(t.id, [events.items, tasks.items, notes.items]);
    });
    return map;
  }, [tags, events.items, tasks.items, notes.items, countUsage]);

  const handleDelete = (tag) => {
    const n = usage[tag.id] || 0;
    if (n > 0) {
      const ok = window.confirm(
        `"${tag.label}" is used on ${n} item${n === 1 ? "" : "s"}. Deleting it will leave those items untagged. Continue?`,
      );
      if (!ok) return;
    }
    removeTag(tag.id);
  };

  return (
    <div className="flex-1 overflow-y-auto p-10 max-w-3xl mx-auto w-full">
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="text-xs uppercase tracking-widest text-clay-500 mb-2">Organize</div>
          <h1 className="font-serif text-5xl tracking-tight text-clay-700">My Tags</h1>
          <p className="text-clay-500 mt-2 text-sm">
            Tags color-code your events, tasks and notes. Edit one here and it updates everywhere it's used.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          data-testid="tags-new-button"
          className="rounded-full bg-clay-700 text-ivory-100 px-5 py-2.5 hover:bg-clay-800 transition-colors flex items-center gap-2 shrink-0"
        >
          <Plus className="w-4 h-4" /> New tag
        </button>
      </div>

      <AnimatePresence initial={false}>
        {creating && (
          <TagEditor
            key="new"
            onCancel={() => setCreating(false)}
            onSave={(patch) => {
              addTag(patch);
              setCreating(false);
            }}
          />
        )}
      </AnimatePresence>

      <motion.ul layout className="divide-y divide-ivory-300 border-t border-b border-ivory-300 mt-2">
        <AnimatePresence initial={false}>
          {tags.map((t) =>
            editingId === t.id ? (
              <TagEditor
                key={t.id}
                initial={t}
                onCancel={() => setEditingId(null)}
                onSave={(patch) => {
                  updateTag(t.id, patch);
                  setEditingId(null);
                }}
              />
            ) : (
              <motion.li
                key={t.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
                className="py-4 flex items-center gap-4 group"
                data-testid={`tag-row-${t.id}`}
                style={{ borderLeft: `4px solid ${t.color}` }}
              >
                <span className="pl-4 flex items-center gap-3 flex-1 min-w-0">
                  <span className="w-4 h-4 rounded-full shrink-0" style={{ background: t.color }} />
                  <span className="font-medium text-clay-700 truncate">{t.label}</span>
                  <span className="text-xs text-clay-500 shrink-0">
                    {usage[t.id] || 0} item{(usage[t.id] || 0) === 1 ? "" : "s"}
                  </span>
                </span>
                <button
                  onClick={() => setEditingId(t.id)}
                  data-testid={`tag-edit-${t.id}`}
                  className="p-2 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors opacity-0 group-hover:opacity-100"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(t)}
                  data-testid={`tag-delete-${t.id}`}
                  className="p-2 rounded-full text-clay-500 hover:text-[#A35C65] hover:bg-[#F5E4E6] transition-colors opacity-0 group-hover:opacity-100"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </motion.li>
            ),
          )}
        </AnimatePresence>
      </motion.ul>

      {tags.length === 0 && !creating && (
        <div className="text-center text-clay-400 italic py-16">No tags yet — create one to start organizing.</div>
      )}
    </div>
  );
}

function TagEditor({ initial, onCancel, onSave }) {
  const [label, setLabel] = useState(initial?.label || "");
  const [color, setColor] = useState(initial?.color || TAG_PALETTE[0]);

  const submit = () => {
    const trimmed = label.trim();
    if (!trimmed) return;
    onSave({ label: trimmed, color });
  };

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className="overflow-hidden"
    >
      <div className="py-4 border-b border-ivory-300 bg-ivory-50 rounded-2xl px-5 my-2" data-testid="tag-editor">
        <input
          autoFocus
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Tag name"
          data-testid="tag-editor-label"
          className="w-full bg-transparent border-b border-ivory-300 focus:border-clay-500 outline-none text-lg font-serif text-clay-700 pb-2 mb-4"
        />
        <div className="flex flex-wrap gap-2 mb-4">
          {TAG_PALETTE.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              data-testid={`tag-color-${c}`}
              className={`w-7 h-7 rounded-full transition-transform ${color === c ? "ring-2 ring-offset-2 ring-offset-ivory-50 scale-110" : "hover:scale-110"}`}
              style={{ background: c, boxShadow: color === c ? `0 0 0 2px ${c}` : "none" }}
              aria-label={c}
            />
          ))}
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            data-testid="tag-editor-cancel"
            className="px-4 py-2 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors inline-flex items-center gap-1.5 text-sm"
          >
            <X className="w-3.5 h-3.5" /> Cancel
          </button>
          <button
            onClick={submit}
            data-testid="tag-editor-save"
            className="px-5 py-2 rounded-full bg-clay-700 text-ivory-100 hover:bg-clay-800 transition-colors inline-flex items-center gap-1.5 text-sm font-medium"
          >
            <Check className="w-3.5 h-3.5" /> Save
          </button>
        </div>
      </div>
    </motion.div>
  );
}
