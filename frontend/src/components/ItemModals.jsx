import React, { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { X, Trash2 } from "lucide-react";
import { dayjs } from "@/lib/dates";
import { DEFAULT_TAGS, EVENT_COLORS } from "@/lib/store";

function Backdrop({ onClose, children, testid }) {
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
        className="w-full max-w-2xl bg-white rounded-[2rem] border border-ivory-300 shadow-[0_30px_80px_-30px_rgba(74,63,53,0.35)] p-8 md:p-10 relative"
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

  const chip = (label, value, testid) => (
    <button
      type="button"
      onClick={() => onDateChange(value)}
      data-testid={testid}
      className={`px-3 py-1 rounded-full text-xs border transition-all ${
        date === value
          ? "border-clay-700 bg-clay-700 text-ivory-100"
          : "border-ivory-300 text-clay-600 hover:border-clay-500 hover:text-clay-700"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {chip("Today", today, `${testidPrefix}-today`)}
        {chip("Tomorrow", tomorrow, `${testidPrefix}-tomorrow`)}
        {chip("Next week", nextWeek, `${testidPrefix}-next-week`)}
      </div>
      <div className={`grid ${showTime ? "grid-cols-2" : "grid-cols-1"} gap-3`}>
        <input
          type="date"
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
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

function TagRow({ tag, setTag, big }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-widest text-clay-500 mb-2">Tag</div>
      <div className="flex flex-wrap gap-2">
        <TagChip active={!tag} onClick={() => setTag(null)} big={big}>None</TagChip>
        {DEFAULT_TAGS.map((t) => (
          <TagChip key={t.id} active={tag?.id === t.id} onClick={() => setTag(t)} color={t.color} big={big}>
            <span className="w-2 h-2 rounded-full" style={{ background: t.color }} />
            {t.label}
          </TagChip>
        ))}
      </div>
    </div>
  );
}

function TagChip({ children, active, onClick, color, big }) {
  const sizeCls = big
    ? "px-4 py-2 text-sm gap-2"
    : "px-3 py-1 text-xs gap-1.5";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center rounded-full transition-all border ${sizeCls} ${
        active ? "bg-white text-clay-700" : "border-ivory-300 text-clay-600 hover:border-clay-500"
      }`}
      style={active && color ? { borderColor: color, color, background: color + "12" } : active ? { borderColor: "#4A3F35" } : undefined}
    >
      {children}
    </button>
  );
}

function ColorRow({ color, setColor }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-widest text-clay-500 mb-2">Color</div>
      <div className="flex flex-wrap gap-3">
        {EVENT_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setColor(c)}
            data-testid={`color-${c}`}
            className={`w-7 h-7 rounded-full transition-transform ${
              color === c ? "ring-2 ring-clay-700 ring-offset-2 ring-offset-white scale-105" : "hover:scale-110"
            }`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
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
  const base = initial ? dayjs(initial.start) : date || dayjs();
  const endBase = initial ? dayjs(initial.end) : endDate || base.add(1, "hour");
  const [title, setTitle] = useState(initial?.title || "");
  const [dt, setDt] = useState(base.format("YYYY-MM-DD"));
  const [start, setStart] = useState(base.format("HH:mm"));
  const [end, setEnd] = useState(endBase.format("HH:mm"));
  const [desc, setDesc] = useState(initial?.description || "");
  const [tag, setTag] = useState(initial?.tag || DEFAULT_TAGS[0]);
  const color = tag?.color || "#735E4F";

  const submit = (e) => {
    e.preventDefault();
    onSave({
      title: title.trim() || "Untitled event",
      start: dayjs(`${dt}T${start}`).toISOString(),
      end: dayjs(`${dt}T${end}`).toISOString(),
      description: desc,
      tag,
      color,
      allDay: false,
    });
  };

  return (
    <Backdrop onClose={onClose} testid="event-modal">
      <form onSubmit={submit}>
        <PillLabel color="#3B82F6">Event</PillLabel>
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
        </div>

        <div className="mt-6">
          <Labeled label="Description">
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Optional" rows={3} className={inputCls} data-testid="event-desc" />
          </Labeled>
        </div>

        <div className="mt-6"><TagRow tag={tag} setTag={setTag} big /></div>
        <Actions onCancel={onClose} saveLabel="Save event" onDelete={onDelete} />
      </form>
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
  const [tag, setTag] = useState(initial?.tag || null);

  const submit = (e) => {
    e.preventDefault();
    onSave({
      title: title.trim() || "Untitled task",
      due: dayjs(`${dt}T${time}`).toISOString(),
      priority,
      tag,
      tagColor: tag?.color,
      completed: initial?.completed || false,
    });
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

        <div className="mt-6"><TagRow tag={tag} setTag={setTag} big /></div>
        <Actions onCancel={onClose} saveLabel="Save task" onDelete={onDelete} />
      </form>
    </Backdrop>
  );
}

// NOTE MODAL
export function NoteModal({ initial, onClose, onSave, onDelete }) {
  const [title, setTitle] = useState(initial?.title || "");
  const [body, setBody] = useState(initial?.body || "");
  const [tag, setTag] = useState(initial?.tag || null);
  const [color, setColor] = useState(initial?.color || EVENT_COLORS[6]);

  const submit = (e) => {
    e.preventDefault();
    onSave({ title: title.trim() || "Untitled", body, tag, color });
  };

  return (
    <Backdrop onClose={onClose} testid="note-modal">
      <form onSubmit={submit}>
        <PillLabel color="#7A5E7A">Note</PillLabel>
        <CloseBtn onClose={onClose} />
        <div className="mt-6"><TitleInput value={title} onChange={setTitle} placeholder="Note title" /></div>
        <div className="mt-6">
          <Labeled label="Body">
            <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a quick thought…" rows={6} className={inputCls} data-testid="note-body" />
          </Labeled>
        </div>
        <div className="mt-6"><TagRow tag={tag} setTag={setTag} /></div>
        <div className="mt-6"><ColorRow color={color} setColor={setColor} /></div>
        <Actions onCancel={onClose} saveLabel="Save note" onDelete={onDelete} />
      </form>
    </Backdrop>
  );
}
