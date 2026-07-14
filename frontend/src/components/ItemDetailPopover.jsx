import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Pencil, Trash2, Clock, CheckCircle2, Link2 } from "lucide-react";
import { dayjs, smartDateTime } from "@/lib/dates";
import { useTagsCtx } from "@/lib/tags";

function contrastText(hex) {
  if (!hex) return "#fff";
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? "#4A3F35" : "#FDFBF8";
}

// A lightweight "quick view" card that appears next to whatever was clicked
// (event / task / note), anywhere in the app — calendar, sidebars, homepage.
// Shows the details plus Edit / Delete, mirroring the Google Calendar pattern
// of "click item -> summary popover -> edit if needed" instead of jumping
// straight into an edit form.
export default function ItemDetailPopover({ open, kind, item, anchorRect, onClose, onEdit, onDelete, onToggleComplete }) {
  const { getTag, getColor } = useTagsCtx();
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const [askScope, setAskScope] = useState(false);

  useLayoutEffect(() => {
    if (!open || !anchorRect) {
      setPos(null);
      return;
    }
    const margin = 12;
    const width = 380;
    const estHeight = 340;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = anchorRect.right + margin;
    if (left + width > vw - margin) left = anchorRect.left - width - margin;
    if (left < margin) left = Math.min(Math.max(margin, anchorRect.left), vw - width - margin);

    let top = anchorRect.top;
    if (top + estHeight > vh - margin) top = Math.max(margin, vh - estHeight - margin);
    if (top < margin) top = margin;

    setPos({ left, top, width });
  }, [open, anchorRect, item?.id]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose?.();
    };
    const onEsc = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("mousedown", onDocDown, true);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocDown, true);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open, onClose]);

  if (!open || !item || !pos) return null;

  const tag = getTag(item);
  const color = getColor(item);

  return (
    <AnimatePresence>
      <motion.div
        ref={ref}
        initial={{ opacity: 0, scale: 0.95, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 6 }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        style={{ position: "fixed", left: pos.left, top: pos.top, width: pos.width, zIndex: 70 }}
        className="bg-white rounded-[1.75rem] border border-ivory-300 shadow-[0_30px_80px_-24px_rgba(74,63,53,0.45)] overflow-hidden"
        data-testid={`detail-popover-${kind}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-2" style={{ background: color }} />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {tag && (
                <span
                  className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-medium pl-2.5 pr-2.5 py-1 rounded-full mb-2"
                  style={{ background: color + "1F", color, borderLeft: `3px solid ${color}` }}
                >
                  {tag.label}
                </span>
              )}
              <h3 className="font-serif text-2xl text-clay-700 leading-snug break-words">{item.title || "Untitled"}</h3>
            </div>
            <button
              onClick={onClose}
              data-testid="detail-close"
              className="p-1.5 rounded-full text-clay-400 hover:text-clay-700 hover:bg-ivory-200 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {kind === "event" && (
            <div className="mt-3 text-sm text-clay-600 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {smartDateTime(item.start, { dateFmt: "dddd, MMM D" })}
                {" – "}
                {dayjs(item.end || dayjs(item.start).add(1, "hour")).format("h:mm A")}
              </span>
            </div>
          )}

          {kind === "task" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {item.due && (
                <div className="text-sm text-clay-600 flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  Due {smartDateTime(item.due)}
                </div>
              )}
              {item.priority && (
                <span className="text-[10px] uppercase tracking-widest text-clay-500">{item.priority} priority</span>
              )}
            </div>
          )}

          {kind === "event" && item.description && (
            <p className="mt-4 text-sm text-clay-600 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto pr-1">
              {item.description}
            </p>
          )}

          {kind === "task" && Array.isArray(item.links) && item.links.length > 0 && (
            <ul className="mt-3 space-y-1.5" data-testid="detail-task-links">
              {item.links.map((link, i) => (
                <li key={i}>
                  <a
                    href={link.url || link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-clay-600 hover:text-clay-800 underline underline-offset-2 break-all"
                  >
                    <Link2 className="w-3.5 h-3.5 shrink-0" />
                    {link.label || link.url || link}
                  </a>
                </li>
              ))}
            </ul>
          )}

          {kind === "note" && (
            <>
              <p className="mt-4 text-base text-clay-700 whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto pr-1">
                {item.body || <span className="italic text-clay-400">No content yet.</span>}
              </p>
              {Array.isArray(item.images) && item.images.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2" data-testid="detail-note-images">
                  {item.images.map((src, i) => (
                    <img key={i} src={src} alt="" className="w-full h-20 object-cover rounded-lg border border-ivory-300" />
                  ))}
                </div>
              )}
            </>
          )}

          <div className="mt-5 pt-4 border-t border-ivory-200 flex items-center justify-end gap-2">
            <button
              onClick={() => (item.recurrence ? setAskScope(true) : onDelete())}
              data-testid="detail-delete"
              className="mr-auto p-2 rounded-full text-clay-500 hover:text-[#A35C65] hover:bg-[#F5E4E6] transition-colors"
              aria-label="Delete"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            {kind === "task" && (
              <button
                onClick={onToggleComplete}
                data-testid="detail-toggle-complete"
                className={`inline-flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full border transition-colors ${
                  item.completed
                    ? "border-olive-500 text-olive-600 bg-olive-500/10"
                    : "border-ivory-300 text-clay-600 hover:border-olive-500 hover:text-olive-600"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {item.completed ? "Completed" : "Mark complete"}
              </button>
            )}
            <button
              onClick={onEdit}
              data-testid="detail-edit"
              className="px-5 py-2 rounded-full bg-clay-700 text-ivory-100 hover:bg-clay-800 transition-colors font-medium inline-flex items-center gap-2 text-sm"
              style={{ background: color, color: contrastText(color) }}
            >
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
          </div>
        </div>
      </motion.div>
      {askScope && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setAskScope(false)}
          data-testid="detail-scope-backdrop"
          className="fixed inset-0 z-[80] bg-clay-800/25 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-[1.5rem] border border-ivory-300 shadow-[0_30px_80px_-24px_rgba(74,63,53,0.45)] p-6"
          >
            <h3 className="font-serif text-xl text-clay-700 mb-1">Delete recurring item</h3>
            <p className="text-sm text-clay-500 mb-5">This item repeats. What would you like to delete?</p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => { setAskScope(false); onDelete("this"); }}
                data-testid="detail-scope-this"
                className="w-full px-4 py-2.5 rounded-xl border border-ivory-300 text-clay-700 hover:bg-ivory-100 transition-colors text-sm font-medium"
              >
                This occurrence
              </button>
              <button
                type="button"
                onClick={() => { setAskScope(false); onDelete("all"); }}
                data-testid="detail-scope-all"
                className="w-full px-4 py-2.5 rounded-xl bg-clay-700 text-ivory-100 hover:bg-clay-800 transition-colors text-sm font-medium"
              >
                All occurrences
              </button>
              <button type="button" onClick={() => setAskScope(false)} data-testid="detail-scope-cancel" className="w-full px-4 py-2 rounded-xl text-clay-500 hover:text-clay-700 transition-colors text-sm">
                Cancel
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
