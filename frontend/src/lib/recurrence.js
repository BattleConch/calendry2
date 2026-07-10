// Recurrence rules for events/tasks. A rule lives only on the "base" item;
// occurrences are expanded live at render time (never persisted individually),
// mirroring the app's existing live-resolution pattern for tags. Per-occurrence
// edits/deletes are stored as sparse overrides on the base item so the rule
// itself stays a single source of truth.
import { dayjs } from "./dates";

export const RECUR_UNITS = [
  { value: "day", label: "day" },
  { value: "week", label: "week" },
  { value: "month", label: "month" },
  { value: "year", label: "year" },
];

export const WEEKDAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

const HARD_CAP_YEARS = 3;
const NEVER_ENDS_CAP = 400;

export function makeOccurrenceId(baseId, index) {
  return `${baseId}::occ${index}`;
}

export function parseOccurrenceId(id) {
  const m = /^(.+)::occ(\d+)$/.exec(String(id || ""));
  if (!m) return null;
  return { baseId: m[1], index: Number(m[2]) };
}

// Expands a single item (event or task) carrying `item.recurrence` into a
// list of virtual occurrence items on `dateField` ("start" for events, "due"
// for tasks). Non-recurring items are returned as a single-element array.
export function expandItem(item, dateField) {
  if (!item?.recurrence || !item[dateField]) return [item];
  const rule = item.recurrence;
  const interval = Math.max(1, Number(rule.interval) || 1);
  const unit = rule.unit || "week";
  const weekdays = unit === "week" && Array.isArray(rule.weekdays) && rule.weekdays.length ? rule.weekdays : null;
  const base = dayjs(item[dateField]);
  const durationMin = dateField === "start" && item.end ? dayjs(item.end).diff(base, "minute") : null;

  const endType = rule.end?.type || "never";
  const endDate = endType === "on" && rule.end?.date ? dayjs(rule.end.date).endOf("day") : null;
  const maxCount = endType === "after" ? Math.max(1, Number(rule.end?.count) || 1) : NEVER_ENDS_CAP;
  const hardCap = dayjs().add(HARD_CAP_YEARS, "year");

  const dates = [];
  if (weekdays) {
    const sorted = [...weekdays].sort((a, b) => a - b);
    let weekStart = base.startOf("week");
    let guard = 0;
    outer: while (dates.length < maxCount && guard < 2000) {
      guard++;
      for (const wd of sorted) {
        const d = weekStart.add(wd, "day").hour(base.hour()).minute(base.minute()).second(0);
        if (d.isBefore(base)) continue;
        if (endDate && d.isAfter(endDate)) break outer;
        if (d.isAfter(hardCap)) break outer;
        dates.push(d);
        if (dates.length >= maxCount) break outer;
      }
      weekStart = weekStart.add(interval, "week");
    }
  } else {
    for (let i = 0; i < maxCount; i++) {
      const d = base.add(i * interval, unit);
      if (endDate && d.isAfter(endDate)) break;
      if (d.isAfter(hardCap)) break;
      dates.push(d);
    }
  }

  const deleted = new Set(item.deletedOccurrences || []);
  const exceptions = item.exceptions || {};

  return dates
    .map((d, index) => {
      if (deleted.has(index)) return null;
      const patch = exceptions[index] || {};
      const occ = { ...item, ...patch };
      occ[dateField] = patch[dateField] || d.toISOString();
      if (dateField === "start" && durationMin != null && !patch.end) {
        occ.end = dayjs(occ[dateField]).add(durationMin, "minute").toISOString();
      }
      // Every occurrence — including the first — gets a synthetic occurrence
      // id so scope resolution (this vs all) is uniform; the base item's own
      // id is never used directly for a recurring item's occurrences.
      occ.id = makeOccurrenceId(item.id, index);
      occ._baseId = item.id;
      occ._occIndex = index;
      occ._isRecurring = true;
      return occ;
    })
    .filter(Boolean);
}

export function expandCollection(items, dateField) {
  return items.flatMap((it) => expandItem(it, dateField));
}

// Apply a patch to a specific occurrence: 'all' rewrites the base item
// directly, 'this' records a sparse per-index override instead.
export function applyOccurrencePatch(collection, id, patch, scope) {
  const parsed = parseOccurrenceId(id);
  if (!parsed || scope === "all") {
    collection.update(parsed ? parsed.baseId : id, patch);
    return;
  }
  const base = collection.items.find((x) => x.id === parsed.baseId);
  if (!base) return;
  const exceptions = { ...(base.exceptions || {}), [parsed.index]: { ...(base.exceptions?.[parsed.index] || {}), ...patch } };
  collection.update(parsed.baseId, { exceptions });
}

export function applyOccurrenceDelete(collection, id, scope) {
  const parsed = parseOccurrenceId(id);
  if (!parsed || scope === "all") {
    collection.remove(parsed ? parsed.baseId : id);
    return;
  }
  const base = collection.items.find((x) => x.id === parsed.baseId);
  if (!base) return;
  collection.update(parsed.baseId, { deletedOccurrences: [...(base.deletedOccurrences || []), parsed.index] });
}

export function summarizeRecurrence(rule) {
  if (!rule) return "Does not repeat";
  const interval = Math.max(1, Number(rule.interval) || 1);
  const unit = rule.unit || "week";
  const unitLabel = interval === 1 ? unit : `${unit}s`;
  let base = interval === 1 ? `Repeats every ${unit}` : `Repeats every ${interval} ${unitLabel}`;
  if (unit === "week" && rule.weekdays?.length) {
    const days = [...rule.weekdays].sort((a, b) => a - b).map((d) => WEEKDAY_LABELS[d]).join(", ");
    base += ` on ${days}`;
  }
  if (rule.end?.type === "on" && rule.end?.date) {
    base += `, until ${dayjs(rule.end.date).format("MMM D, YYYY")}`;
  } else if (rule.end?.type === "after" && rule.end?.count) {
    base += `, ${rule.end.count} time${rule.end.count === 1 ? "" : "s"}`;
  }
  return base;
}
