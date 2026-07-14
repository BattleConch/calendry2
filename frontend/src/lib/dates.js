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

// Returns "Today" / "Tomorrow" / "Yesterday" when `d` falls on one of those
// days relative to now, otherwise null so callers can fall back to a normal
// date format.
export function relativeDayLabel(d) {
  const target = dayjs(d).startOf("day");
  const diff = target.diff(dayjs().startOf("day"), "day");
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return null;
}

// Date label that swaps in "Today"/"Tomorrow"/"Yesterday" where applicable,
// otherwise formats with `fallbackFmt` (defaults to a weekday + month/day).
export function smartDate(d, fallbackFmt = "ddd, MMM D") {
  return relativeDayLabel(d) || dayjs(d).format(fallbackFmt);
}

// Combines smartDate with a time, e.g. "Today · 8:32 PM" or "Fri, Jul 17 · 8:32 PM".
export function smartDateTime(d, { dateFmt = "ddd, MMM D", timeFmt = "h:mm A", sep = " · " } = {}) {
  return `${smartDate(d, dateFmt)}${sep}${dayjs(d).format(timeFmt)}`;
}

export const HOURS = Array.from({ length: 24 }, (_, i) => i); // 0..23
