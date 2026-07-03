import dayjs from "dayjs";
import weekOfYear from "dayjs/plugin/weekOfYear";
import isoWeek from "dayjs/plugin/isoWeek";
import advancedFormat from "dayjs/plugin/advancedFormat";

dayjs.extend(weekOfYear);
dayjs.extend(isoWeek);
dayjs.extend(advancedFormat);

export { dayjs };

// Sunday-first week
export function startOfWeek(d) {
  const dj = dayjs(d);
  const dow = dj.day(); // 0 Sun .. 6 Sat
  return dj.subtract(dow, "day").startOf("day");
}

export function weekDays(d) {
  const start = startOfWeek(d);
  return Array.from({ length: 7 }, (_, i) => start.add(i, "day"));
}

export function monthGrid(d) {
  const first = dayjs(d).startOf("month");
  const gridStart = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => gridStart.add(i, "day"));
}

export function fmt(d, f) {
  return dayjs(d).format(f);
}

export function sameDay(a, b) {
  return dayjs(a).isSame(dayjs(b), "day");
}

export function isToday(d) {
  return sameDay(d, dayjs());
}

export const HOURS = Array.from({ length: 24 }, (_, i) => i); // 0..23
