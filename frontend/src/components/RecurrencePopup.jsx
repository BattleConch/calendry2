import React, { useState } from "react";
import { motion } from "framer-motion";
import { ChevronUp, ChevronDown, X } from "lucide-react";
import { dayjs } from "@/lib/dates";
import { RECUR_UNITS, WEEKDAY_LABELS } from "@/lib/recurrence";

const fieldCls =
  "bg-ivory-100 border border-ivory-300 rounded-xl px-3 py-2 text-clay-700 focus:outline-none focus:border-clay-700 transition-colors";

// Google-Calendar-style "Custom recurrence" popup: repeat interval + unit,
// weekday toggles (for weekly rules), and an end condition.
export default function RecurrencePopup({ initial, baseDate, onCancel, onSave, onClear }) {
  const base = dayjs(baseDate || undefined);
  const [interval, setInterval_] = useState(initial?.interval || 1);
  const [unit, setUnit] = useState(initial?.unit || "week");
  const [weekdays, setWeekdays] = useState(initial?.weekdays?.length ? initial.weekdays : [base.day()]);
  const [endType, setEndType] = useState(initial?.end?.type || "never");
  const [endDate, setEndDate] = useState(initial?.end?.date || base.add(1, "month").format("YYYY-MM-DD"));
  const [endCount, setEndCount] = useState(initial?.end?.count || 13);

  const toggleWeekday = (d) => {
    setWeekdays((prev) => (prev.includes(d) ? (prev.length > 1 ? prev.filter((x) => x !== d) : prev) : [...prev, d].sort()));
  };

  const submit = () => {
    onSave({
      interval: Math.max(1, Number(interval) || 1),
      unit,
      weekdays: unit === "week" ? weekdays : undefined,
      end:
        endType === "never"
          ? { type: "never" }
          : endType === "on"
          ? { type: "on", date: endDate }
          : { type: "after", count: Math.max(1, Number(endCount) || 1) },
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCancel}
      data-testid="recurrence-popup-backdrop"
      className="fixed inset-0 z-[60] bg-clay-800/25 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        data-testid="recurrence-popup"
        className="w-full max-w-md bg-white rounded-[1.75rem] border border-ivory-300 shadow-[0_30px_80px_-24px_rgba(74,63,53,0.45)] p-7 relative"
      >
        <button
          type="button"
          onClick={onCancel}
          className="absolute top-5 right-5 p-2 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors"
          data-testid="recurrence-close"
        >
          <X className="w-4 h-4" />
        </button>

        <h3 className="font-serif text-2xl text-clay-700 mb-6">Custom recurrence</h3>

        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-sm text-clay-600">Repeat every</span>
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={1}
              value={interval}
              onChange={(e) => setInterval_(e.target.value)}
              className={`${fieldCls} w-16 text-center`}
              data-testid="recurrence-interval"
            />
            <div className="flex flex-col -ml-1">
              <button type="button" onClick={() => setInterval_((v) => Math.max(1, Number(v || 1) + 1))} className="text-clay-500 hover:text-clay-700">
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => setInterval_((v) => Math.max(1, Number(v || 1) - 1))} className="text-clay-500 hover:text-clay-700">
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <select value={unit} onChange={(e) => setUnit(e.target.value)} className={fieldCls} data-testid="recurrence-unit">
            {RECUR_UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
        </div>

        {unit === "week" && (
          <div className="mt-6">
            <div className="text-sm text-clay-600 mb-2">Repeat on</div>
            <div className="flex items-center gap-2">
              {WEEKDAY_LABELS.map((label, d) => {
                const active = weekdays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleWeekday(d)}
                    data-testid={`recurrence-weekday-${d}`}
                    className={`w-8 h-8 rounded-full text-xs font-medium transition-all ${
                      active ? "bg-clay-700 text-ivory-100" : "bg-ivory-100 text-clay-500 hover:bg-ivory-200"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6">
          <div className="text-sm text-clay-600 mb-2">Ends</div>
          <div className="space-y-2.5">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="radio" name="rp-end" checked={endType === "never"} onChange={() => setEndType("never")} data-testid="recurrence-end-never" />
              <span className="text-sm text-clay-700">Never</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="radio" name="rp-end" checked={endType === "on"} onChange={() => setEndType("on")} data-testid="recurrence-end-on" />
              <span className="text-sm text-clay-700 w-8">On</span>
              <input
                type="date"
                value={endDate}
                disabled={endType !== "on"}
                onChange={(e) => setEndDate(e.target.value)}
                className={`${fieldCls} disabled:opacity-50`}
                data-testid="recurrence-end-date"
              />
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="radio" name="rp-end" checked={endType === "after"} onChange={() => setEndType("after")} data-testid="recurrence-end-after" />
              <span className="text-sm text-clay-700 w-8">After</span>
              <input
                type="number"
                min={1}
                value={endCount}
                disabled={endType !== "after"}
                onChange={(e) => setEndCount(e.target.value)}
                className={`${fieldCls} w-20 text-center disabled:opacity-50`}
                data-testid="recurrence-end-count"
              />
              <span className="text-sm text-clay-600">occurrences</span>
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 mt-8">
          {initial && onClear && (
            <button
              type="button"
              onClick={onClear}
              data-testid="recurrence-clear"
              className="mr-auto text-sm text-[#A35C65] hover:underline"
            >
              Don't repeat
            </button>
          )}
          <button type="button" onClick={onCancel} data-testid="recurrence-cancel" className="px-5 py-2 rounded-full border border-ivory-300 text-clay-700 hover:bg-ivory-200 transition-colors">
            Cancel
          </button>
          <button type="button" onClick={submit} data-testid="recurrence-done" className="px-6 py-2.5 rounded-full bg-clay-700 text-ivory-100 hover:bg-clay-800 transition-colors font-medium">
            Done
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
