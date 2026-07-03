import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { dayjs, monthGrid, isToday, sameDay } from "@/lib/dates";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function MiniMonth({ cursor, onSelect }) {
  const [month, setMonth] = useState(cursor);
  const days = monthGrid(month);
  const monthIndex = month.month();

  React.useEffect(() => {
    if (!dayjs(cursor).isSame(month, "month")) setMonth(cursor);
  }, [cursor, month]);

  return (
    <div className="rounded-2xl border border-ivory-300 bg-white/60 p-3">
      <div className="flex items-center justify-between mb-2 px-1">
        <button
          className="p-1 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200"
          onClick={() => setMonth((m) => m.subtract(1, "month"))}
          data-testid="mini-prev"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <AnimatePresence mode="wait">
          <motion.div
            key={month.format("YYYY-MM")}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="font-serif text-sm text-clay-700"
          >
            {month.format("MMMM YYYY")}
          </motion.div>
        </AnimatePresence>
        <button
          className="p-1 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200"
          onClick={() => setMonth((m) => m.add(1, "month"))}
          data-testid="mini-next"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-[10px] text-clay-500 text-center mb-1">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={i}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {days.map((d) => {
          const inMonth = d.month() === monthIndex;
          const isSel = sameDay(d, cursor);
          const t = isToday(d);
          return (
            <button
              key={d.format("YYYY-MM-DD")}
              onClick={() => onSelect(d)}
              className={`h-6 w-6 mx-auto rounded-full text-[11px] transition-colors
                ${inMonth ? "text-clay-700" : "text-clay-400"}
                ${isSel ? "bg-clay-700 text-ivory-100" : t ? "bg-ivory-200 text-clay-700" : "hover:bg-ivory-200"}
              `}
              data-testid={`mini-day-${d.format("YYYY-MM-DD")}`}
            >
              {d.date()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
