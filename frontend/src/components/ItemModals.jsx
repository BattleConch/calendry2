import React, { useState } from "react";
import { motion } from "framer-motion";
import { X, Trash2, Repeat, Link2, Image as ImageIcon } from "lucide-react";
import { dayjs } from "@/lib/dates";
import { useTagsCtx } from "@/lib/tags";
import { summarizeRecurrence } from "@/lib/recurrence";
import { fileToDataUrl } from "@/lib/images";
import RecurrencePopup from "@/components/RecurrencePopup";

function Backdrop({ onClose, children, testid, size = "max-w-2xl" }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      data-testid={testid}
      className="fixed inset-0 z-50 bg-clay-800/25 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div
        layoutId="active-modal"
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 300, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${size} bg-white rounded-[2rem] border border-ivory-300 shadow-[0_30px_80px_-30px_rgba(74,63,53,0.35)] p-8 md:p-10 relative max-h-[90vh] overflow-y-auto`}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

const PillLabel = ({ children, color = "#735E4F" }) => (
  <span
    className="text-[10px] uppercase tracking-widest font-medium px-2.5 py-1 rounded-full"
    style={{ background: color + "1A", color }}
  >
    {children}
  </span>
);

const CloseBtn = ({ onClose }) => (
  <button
    onClick={onClose}
    data-testid="modal-close"
    className="absolute top-5 right-5 p-2 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors"
  >
    <X className="w-4 h-4" />
  </button>
);

const TitleInput = ({ value, onChange, placeholder }) => (
  <input
    value={value}
    autoFocus
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    data-testid="modal-title-input"
    className="w-full bg-transparent border-b border-ivory-300 py-2 font-serif text-3xl text-clay-700 placeholder:text-clay-400 focus:outline-none focus:border-clay-700 transition-colors"
  />
);

const Labeled = ({ label, children }) => (
  <div>
    <div className="text-xs uppercase tracking-widest text-clay-500 mb-1.5">{label}</div>
    {children}
  </div>
);

const inputCls =
  "w-full bg-ivory-100 border border-ivory-300 rounded-xl px-3 py-2 text-clay-700 focus:outline-none focus:border-clay-700 transition-colors";

// Custom date+time picker with Today/Tomorrow shortcuts
function DateTimePicker({ date, time, onDateChange, onTimeChange, showTime = true, testidPrefix = "dt" }) {
  const today = dayjs().format("YYYY-MM-DD");
  const tomorrow = dayjs().add(1, "day").format("YYYY-MM-DD");
  const nextWeek = dayjs().add(7, "day").format("YYYY-MM-DD");
  // Chip "active" state is tracked explicitly (not just derived from date
  // equality) so a chip can be deselected — clicking an already-active chip
  // just clears its highlight without touching the chosen date.
  const [activeChip, setActiveChip] = useState(null);

  const chip = (key, label, value, testid) => {
    const active = activeChip === key;
    return (
      <button
        type="button"
        onClick={() => {
          if (active) {
            setActiveChip(null);
          } else {
            setActiveChip(key);
            onDateChange(value);
          }
        }}
        data-testid={testid}
        className={`px-3 py-1 rounded-full text-xs border transition-all ${
          active
            ? "border-clay-700 bg-clay-700 text-ivory-100"
            : "border-ivory-300 text-clay-600 hover:border-clay-500 hover:text-clay-700"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {chip("today", "Today", today, `${testidPrefix}-today`)}
        {chip("tomorrow", "Tomorrow", tomorrow, `${testidPrefix}-tomorrow`)}
        {chip("nextWeek", "Next week", nextWeek, `${testidPrefix}-next-week`)}
      </div>
      <div className={`grid ${showTime ? "grid-cols-2" : "grid-cols-1"} gap-3`}>
        <input
          type="date"
          value={date}
          onChange={(e) => {
            setActiveChip(null);
            onDateChange(e.target.value);
          }}
          className={inputCls}
          data-testid={`${testidPrefix}-date`}
        />
        {showTime && (
          <input
            type="time"
            value={time}
            onChange={(e) => onTimeChange(e.target.value)}
            className={inputCls}
            data-testid={`${testidPrefix}-time`}
          />
        )}
      </div>
    </div>
  );
}

// Tag picker — enlarged chips (color options no longer live here: an item's
// color always comes from its tag now, resolved live from the tags collection).
function TagRow({ tagId, setTagId }) {
  const { tags } = useTagsCtx();
  return (
    <div>
      <div className="text-xs uppercase tracking-widest text-clay-500 mb-2">Tag</div>
      <div className="flex flex-wrap gap-2.5">
        <TagChip active={!tagId} onClick={() => setTagId(null)}>
          None
        </TagChip>
        {tags.map((t) => (
          <TagChip key={t.id} active={tagId === t.id} onClick={() => setTagId(t.id)} color={t.color}>
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: t.color }} />
            {t.label}
          </TagChip>
        ))}
      </div>
    </div>
  );
}

function TagChip({ children, active, onClick, color }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center rounded-full transition-all border px-5 py-2.5 text-sm gap-2.5 font-medium ${
        active ? "bg-white text-clay-700" : "border-ivory-300 text-clay-600 hover:border-clay-500"
      }`}
      style={
        active && color
          ? { borderLeft: `4px solid ${color}`, borderTop: `1px solid ${color}55`, borderRight: `1px solid ${color}55`, borderBottom: `1px solid ${color}55`, color, background: color + "12" }
          : active
          ? { borderColor: "var(--clay-700)" }
          : undefined
      }
    >
      {children}
    </button>
  );
}

// Add/remove link URLs — used by the task modal to attach reference links.
function LinksField({ links, setLinks }) {
  const [draft, setDraft] = useState("");
  const addLink = () => {
    const url = draft.trim();
    if (!url) return;
    setLinks([...links, { url: /^https?:\/\//i.test(url) ? url : `https://${url}`, label: "" }]);
    setDraft("");
  };
  return (
    <div>
      <div className="text-xs uppercase tracking-widest text-clay-500 mb-1.5">Links</div>
      {links.length > 0 && (
        <ul className="mb-2 space-y-1.5">
          {links.map((link, i) => (
            <li key={i} className="flex items-center gap-2 bg-ivory-100 border border-ivory-300 rounded-xl px-3 py-2">
              <Link2 className="w-3.5 h-3.5 text-clay-500 shrink-0" />
              <span className="flex-1 text-sm text-clay-700 truncate">{link.url || link}</span>
              <button
                type="button"
                onClick={() => setLinks(links.filter((_, idx) => idx !== i))}
                data-testid={`task-link-remove-${i}`}
                className="text-clay-400 hover:text-[#A35C65] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addLink();
            }
          }}
          placeholder="Paste a link…"
          data-testid="task-link-input"
          className={inputCls}
        />
        <button
          type="button"
          onClick={addLink}
          data-testid="task-link-add"
          className="px-4 rounded-xl border border-ivory-300 text-clay-600 hover:border-clay-500 hover:text-clay-700 transition-colors text-sm shrink-0"
        >
          Add
        </button>
      </div>
    </div>
  );
}

// "Repeat" control shown next to the date/time fields — opens the Custom
// recurrence popup and shows a plain-language summary of the current rule.
function RepeatRow({ recurrence, onChange, baseDate }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="repeat-button"
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs border transition-all ${
          recurrence ? "border-clay-700 bg-clay-700 text-ivory-100" : "border-ivory-300 text-clay-600 hover:border-clay-500 hover:text-clay-700"
        }`}
      >
        <Repeat className="w-3.5 h-3.5" />
        {summarizeRecurrence(recurrence)}
      </button>
      {open && (
        <RecurrencePopup
          initial={recurrence}
          baseDate={baseDate}
          onCancel={() => setOpen(false)}
          onSave={(rule) => {
            onChange(rule);
            setOpen(false);
          }}
          onClear={
            recurrence
              ? () => {
                  onChange(null);
                  setOpen(false);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

// Shown on save/delete of an item that already has a recurrence rule — lets
// the user choose whether the change applies to just this occurrence or the
// whole series, mirroring Google Calendar's edit/delete prompt.
function RecurrenceScopeDialog({ verb, onChoose, onCancel }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCancel}
      data-testid="recurrence-scope-backdrop"
      className="fixed inset-0 z-[65] bg-clay-800/25 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        transition={{ type: "spring", stiffness: 340, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white rounded-[1.5rem] border border-ivory-300 shadow-[0_30px_80px_-24px_rgba(74,63,53,0.45)] p-6"
      >
        <h3 className="font-serif text-xl text-clay-700 mb-1">{verb} recurring item</h3>
        <p className="text-sm text-clay-500 mb-5">This item repeats. What would you like to {verb.toLowerCase()}?</p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onChoose("this")}
            data-testid="scope-this"
            className="w-full px-4 py-2.5 rounded-xl border border-ivory-300 text-clay-700 hover:bg-ivory-100 transition-colors text-sm font-medium"
          >
            This occurrence
          </button>
          <button
            type="button"
            onClick={() => onChoose("all")}
            data-testid="scope-all"
            className="w-full px-4 py-2.5 rounded-xl bg-clay-700 text-ivory-100 hover:bg-clay-800 transition-colors text-sm font-medium"
          >
            All occurrences
          </button>
          <button type="button" onClick={onCancel} data-testid="scope-cancel" className="w-full px-4 py-2 rounded-xl text-clay-500 hover:text-clay-700 transition-colors text-sm">
            Cancel
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Actions({ onCancel, onSave, saveLabel = "Save", onDelete }) {
  return (
    <div className="flex items-center justify-end gap-3 mt-8">
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          data-testid="modal-delete"
          className="mr-auto p-2 rounded-full text-clay-500 hover:text-[#A35C65] hover:bg-[#F5E4E6] transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
      <button
        type="button"
        onClick={onCancel}
        data-testid="modal-cancel"
        className="px-5 py-2 rounded-full border border-ivory-300 text-clay-700 hover:bg-ivory-200 transition-colors"
      >
        Cancel
      </button>
      <button
        type="submit"
        data-testid="modal-save"
        className="px-6 py-2.5 rounded-full bg-clay-700 text-ivory-100 hover:bg-clay-800 transition-colors font-medium"
      >
        {saveLabel}
      </button>
    </div>
  );
}

// EVENT MODAL
export function EventModal({ initial, date, endDate, onClose, onSave, onDelete }) {
  const { tags } = useTagsCtx();
  const base = initial ? dayjs(initial.start) : date || dayjs();
  const endBase = initial ? dayjs(initial.end) : endDate || base.add(1, "hour");
  const [title, setTitle] = useState(initial?.title || "");
  const [dt, setDt] = useState(base.format("YYYY-MM-DD"));
  const [start, setStart] = useState(base.format("HH:mm"));
  const [end, setEnd] = useState(endBase.format("HH:mm"));
  const [desc, setDesc] = useState(initial?.description || "");
  const [tagId, setTagId] = useState(initial?.tagId ?? initial?.tag?.id ?? tags[0]?.id ?? null);
  const [recurrence, setRecurrence] = useState(initial?.recurrence || null);
  const color = tags.find((t) => t.id === tagId)?.color || "#735E4F";
  const isRecurring = !!initial?.recurrence;
  const [scopeRequest, setScopeRequest] = useState(null); // { type: 'save' | 'delete', payload? }

  const buildPayload = () => ({
    title: title.trim() || "Untitled event",
    start: dayjs(`${dt}T${start}`).toISOString(),
    end: dayjs(`${dt}T${end}`).toISOString(),
    description: desc,
    tagId,
    allDay: false,
    recurrence,
  });

  const submit = (e) => {
    e.preventDefault();
    const payload = buildPayload();
    if (isRecurring) setScopeRequest({ type: "save", payload });
    else onSave(payload);
  };

  const handleDeleteClick = () => {
    if (isRecurring) setScopeRequest({ type: "delete" });
    else onDelete();
  };

  return (
    <Backdrop onClose={onClose} testid="event-modal">
      <form onSubmit={submit}>
        <PillLabel color={color}>Event</PillLabel>
        <CloseBtn onClose={onClose} />
        <div className="mt-6"><TitleInput value={title} onChange={setTitle} placeholder="Add title" /></div>

        <div className="mt-6">
          <Labeled label="When">
            <DateTimePicker date={dt} time={start} onDateChange={setDt} onTimeChange={setStart} testidPrefix="event" />
          </Labeled>
          <div className="mt-3">
            <Labeled label="Ends at">
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={inputCls} data-testid="event-end" />
            </Labeled>
          </div>
          <RepeatRow recurrence={recurrence} onChange={setRecurrence} baseDate={dt} />
        </div>

        <div className="mt-6">
          <Labeled label="Description">
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Optional" rows={3} className={inputCls} data-testid="event-desc" />
          </Labeled>
        </div>

        <div className="mt-6"><TagRow tagId={tagId} setTagId={setTagId} /></div>
        <Actions onCancel={onClose} saveLabel="Save event" onDelete={onDelete ? handleDeleteClick : undefined} />
      </form>
      {scopeRequest && (
        <RecurrenceScopeDialog
          verb={scopeRequest.type === "save" ? "Save" : "Delete"}
          onCancel={() => setScopeRequest(null)}
          onChoose={(scope) => {
            if (scopeRequest.type === "save") onSave(scopeRequest.payload, scope);
            else onDelete(scope);
            setScopeRequest(null);
          }}
        />
      )}
    </Backdrop>
  );
}

// TASK MODAL
export function TaskModal({ initial, date, onClose, onSave, onDelete }) {
  const base = initial?.due ? dayjs(initial.due) : date || dayjs();
  const [title, setTitle] = useState(initial?.title || "");
  const [dt, setDt] = useState(base.format("YYYY-MM-DD"));
  const [time, setTime] = useState(base.format("HH:mm"));
  const [priority, setPriority] = useState(initial?.priority || "medium");
  const [tagId, setTagId] = useState(initial?.tagId ?? initial?.tag?.id ?? null);
  const [recurrence, setRecurrence] = useState(initial?.recurrence || null);
  const [links, setLinks] = useState(initial?.links || []);
  const isRecurring = !!initial?.recurrence;
  const [scopeRequest, setScopeRequest] = useState(null);

  const buildPayload = () => ({
    title: title.trim() || "Untitled task",
    due: dayjs(`${dt}T${time}`).toISOString(),
    priority,
    tagId,
    completed: initial?.completed || false,
    recurrence,
    links,
  });

  const submit = (e) => {
    e.preventDefault();
    const payload = buildPayload();
    if (isRecurring) setScopeRequest({ type: "save", payload });
    else onSave(payload);
  };

  const handleDeleteClick = () => {
    if (isRecurring) setScopeRequest({ type: "delete" });
    else onDelete();
  };

  return (
    <Backdrop onClose={onClose} testid="task-modal">
      <form onSubmit={submit}>
        <PillLabel color="#617A4D">Task</PillLabel>
        <CloseBtn onClose={onClose} />
        <div className="mt-6"><TitleInput value={title} onChange={setTitle} placeholder="What needs doing?" /></div>

        <div className="mt-6">
          <Labeled label="Due">
            <DateTimePicker date={dt} time={time} onDateChange={setDt} onTimeChange={setTime} testidPrefix="task" />
          </Labeled>
          <RepeatRow recurrence={recurrence} onChange={setRecurrence} baseDate={dt} />
        </div>

        <div className="mt-6">
          <Labeled label="Priority">
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputCls} data-testid="task-priority">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </Labeled>
        </div>

        <div className="mt-6"><LinksField links={links} setLinks={setLinks} /></div>

        <div className="mt-6"><TagRow tagId={tagId} setTagId={setTagId} /></div>
        <Actions onCancel={onClose} saveLabel="Save task" onDelete={onDelete ? handleDeleteClick : undefined} />
      </form>
      {scopeRequest && (
        <RecurrenceScopeDialog
          verb={scopeRequest.type === "save" ? "Save" : "Delete"}
          onCancel={() => setScopeRequest(null)}
          onChoose={(scope) => {
            if (scopeRequest.type === "save") onSave(scopeRequest.payload, scope);
            else onDelete(scope);
            setScopeRequest(null);
          }}
        />
      )}
    </Backdrop>
  );
}

// NOTE MODAL
export function NoteModal({ initial, onClose, onSave, onDelete }) {
  const { tags } = useTagsCtx();
  const [title, setTitle] = useState(initial?.title || "");
  const [body, setBody] = useState(initial?.body || "");
  const [images, setImages] = useState(initial?.images || []);
  const [tagId, setTagId] = useState(initial?.tagId ?? initial?.tag?.id ?? tags[0]?.id ?? null);
  const [uploading, setUploading] = useState(false);
  const color = tags.find((t) => t.id === tagId)?.color || "#735E4F";

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) return;
    setUploading(true);
    try {
      const dataUrls = await Promise.all(files.map((f) => fileToDataUrl(f)));
      setImages((prev) => [...prev, ...dataUrls]);
    } finally {
      setUploading(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    onSave({ title: title.trim() || "Untitled", body, images, tagId });
  };

  return (
    <Backdrop onClose={onClose} testid="note-modal" size="max-w-4xl">
      <form onSubmit={submit} className="flex flex-col">
        <PillLabel color={color}>Note</PillLabel>
        <CloseBtn onClose={onClose} />
        <div className="mt-6"><TitleInput value={title} onChange={setTitle} placeholder="Note title" /></div>
        <div className="mt-6 flex-1">
          <Labeled label="Body">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write a quick thought…"
              rows={16}
              className={inputCls + " text-base leading-relaxed min-h-[40vh]"}
              data-testid="note-body"
            />
          </Labeled>
        </div>

        <div className="mt-6">
          <div className="text-xs uppercase tracking-widest text-clay-500 mb-1.5">Images</div>
          {images.length > 0 && (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 mb-3">
              {images.map((src, i) => (
                <div key={i} className="relative group">
                  <img src={src} alt="" className="w-full h-20 object-cover rounded-lg border border-ivory-300" />
                  <button
                    type="button"
                    onClick={() => setImages(images.filter((_, idx) => idx !== i))}
                    data-testid={`note-image-remove-${i}`}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-clay-700 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-ivory-400 text-clay-500 hover:border-clay-500 hover:text-clay-700 transition-colors text-sm cursor-pointer">
            <ImageIcon className="w-4 h-4" />
            {uploading ? "Adding…" : "Add image"}
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
              data-testid="note-image-input"
              className="hidden"
            />
          </label>
        </div>

        <div className="mt-6"><TagRow tagId={tagId} setTagId={setTagId} /></div>
        <Actions onCancel={onClose} saveLabel="Save note" onDelete={onDelete} />
      </form>
    </Backdrop>
  );
}
