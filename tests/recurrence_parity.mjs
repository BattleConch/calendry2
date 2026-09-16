#!/usr/bin/env node
/**
 * recurrence_parity.mjs
 *
 * Runs the same behavioral fixture against BOTH recurrence implementations:
 *   • frontend/src/lib/recurrence.js
 *   • mobile/src/lib/recurrence.js
 *
 * Any divergence between the two copies causes the relevant test to fail.
 * Run with:   node tests/recurrence_parity.mjs
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import dayjsLib from "../frontend/node_modules/dayjs/dayjs.min.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

// ---------------------------------------------------------------------------
// Module loader
// Both recurrence files are ESM with `import { dayjs } from "./dates"`.
// We strip that import and every `export` keyword, then evaluate the remaining
// code inside a Function so all top-level declarations are in scope and the
// real dayjs instance is injected via the function argument.
// ---------------------------------------------------------------------------
function loadRecurrence(filePath) {
  let code = readFileSync(filePath, "utf8");

  // Drop the ./dates import line
  code = code.replace(
    /^\s*import\s+\{[^}]*\}\s+from\s+['"]\.\/dates['"]\s*;?\s*$/m,
    ""
  );
  // Drop any other import lines (there are none currently, but be safe)
  code = code.replace(/^\s*import\s+.*$/gm, "");
  // Strip `export` keyword from declarations so they become plain locals
  code = code.replace(/^export\s+(const|let|function|class)\s+/gm, "$1 ");
  // Strip bare re-export blocks like `export { … }` (none currently, but safe)
  code = code.replace(/^export\s+\{[^}]*\}\s*;?\s*$/gm, "");

  // Build and call the wrapper function. Everything declared in `code` is in
  // scope so the return object can reference any of the named exports.
  // eslint-disable-next-line no-new-func
  const factory = new Function(
    "dayjs",
    `"use strict";
${code}
return {
  makeOccurrenceId,
  parseOccurrenceId,
  expandItem,
  expandCollection,
  applyOccurrencePatch,
  applyOccurrenceDelete,
  summarizeRecurrence,
};`
  );

  return factory(dayjsLib);
}

const FRONTEND = loadRecurrence(
  resolve(ROOT, "frontend/src/lib/recurrence.js")
);
const MOBILE = loadRecurrence(resolve(ROOT, "mobile/src/lib/recurrence.js"));
const IMPLS = { frontend: FRONTEND, mobile: MOBILE };

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Simple mutable collection compatible with applyOccurrence* helpers. */
function makeCollection(items) {
  const col = {
    items: items.map((x) => ({ ...x })),
    update(id, patch) {
      const item = col.items.find((x) => x.id === id);
      if (item) Object.assign(item, patch);
    },
    remove(id) {
      const idx = col.items.findIndex((x) => x.id === id);
      if (idx >= 0) col.items.splice(idx, 1);
    },
  };
  return col;
}

/**
 * Normalise an occurrence list to a stable JSON snapshot for comparison.
 * We pluck only the fields we care about so tests are not sensitive to
 * transient fields like `_baseId` (identical in both impls anyway).
 */
function snap(occs) {
  return occs.map((o) => ({
    id: o.id,
    _occIndex: o._occIndex,
    _isRecurring: o._isRecurring,
    title: o.title,
    start: o.start ? dayjsLib(o.start).toISOString() : undefined,
    due: o.due ? dayjsLib(o.due).toISOString() : undefined,
    end: o.end ? dayjsLib(o.end).toISOString() : undefined,
    notes: o.notes,
  }));
}

// Base date: 2025-01-06 (Monday) at 09:00 UTC — chosen so weekday arithmetic
// is deterministic regardless of when the test suite runs.
const BASE_START = "2025-01-06T09:00:00.000Z";
const BASE_END   = "2025-01-06T10:00:00.000Z"; // 60-min duration

// ---------------------------------------------------------------------------
// Behavioural fixture — each case is run against BOTH implementations and the
// serialised outputs are compared, so any divergence causes a failure.
// ---------------------------------------------------------------------------

describe("recurrence parity: frontend vs mobile", () => {

  // ── Helpers ──────────────────────────────────────────────────────────────

  function forBoth(label, fn) {
    test(label, () => {
      const results = {};
      for (const [name, impl] of Object.entries(IMPLS)) {
        results[name] = fn(impl);
      }
      assert.deepEqual(
        results.frontend,
        results.mobile,
        `Frontend and mobile produced different results for: ${label}`
      );
    });
  }

  // ── ID utilities ─────────────────────────────────────────────────────────

  test("makeOccurrenceId / parseOccurrenceId round-trip", () => {
    for (const impl of Object.values(IMPLS)) {
      const id = impl.makeOccurrenceId("task-abc", 7);
      assert.equal(id, "task-abc::occ7");
      assert.deepEqual(impl.parseOccurrenceId(id), { baseId: "task-abc", index: 7 });
      assert.equal(impl.parseOccurrenceId("plain-id"), null);
      assert.equal(impl.parseOccurrenceId(""), null);
      assert.equal(impl.parseOccurrenceId(null), null);
    }
  });

  forBoth("makeOccurrenceId produces identical ids", (impl) =>
    [0, 1, 99].map((i) => impl.makeOccurrenceId("evt-1", i))
  );

  forBoth("parseOccurrenceId produces identical results", (impl) =>
    ["evt-1::occ0", "evt-1::occ99", "plain", null, ""].map((s) =>
      impl.parseOccurrenceId(s)
    )
  );

  // ── Non-recurring passthrough ─────────────────────────────────────────────

  forBoth("non-recurring item returned as-is (events)", (impl) => {
    const item = { id: "e1", title: "No recurrence", start: BASE_START };
    return snap(impl.expandItem(item, "start"));
  });

  forBoth("non-recurring item returned as-is (tasks)", (impl) => {
    const item = { id: "t1", title: "Plain task", due: BASE_START };
    return snap(impl.expandItem(item, "due"));
  });

  forBoth("item with missing dateField returned as-is", (impl) => {
    const item = {
      id: "e2",
      title: "No date",
      recurrence: { unit: "week", interval: 1 },
    };
    return snap(impl.expandItem(item, "start"));
  });

  // ── Weekly recurrence ─────────────────────────────────────────────────────

  forBoth("weekly — every week, 5 occurrences (after count)", (impl) => {
    const item = {
      id: "w1",
      title: "Weekly meeting",
      start: BASE_START,
      end: BASE_END,
      recurrence: { unit: "week", interval: 1, end: { type: "after", count: 5 } },
    };
    const occs = impl.expandItem(item, "start");
    assert.equal(occs.length, 5, `Expected 5 weekly occurrences, got ${occs.length}`);
    return snap(occs);
  });

  forBoth("weekly — every 2 weeks, specific weekdays (Mon=1, Wed=3), 6 occurrences", (impl) => {
    const item = {
      id: "w2",
      title: "Bi-weekly MWF",
      start: BASE_START,
      end: BASE_END,
      recurrence: {
        unit: "week",
        interval: 2,
        weekdays: [1, 3],
        end: { type: "after", count: 6 },
      },
    };
    const occs = impl.expandItem(item, "start");
    assert.equal(occs.length, 6, `Expected 6 bi-weekly occurrences, got ${occs.length}`);
    return snap(occs);
  });

  forBoth("weekly — until end date", (impl) => {
    const item = {
      id: "w3",
      title: "Weekly until Feb",
      start: BASE_START,
      end: BASE_END,
      recurrence: {
        unit: "week",
        interval: 1,
        end: { type: "on", date: "2025-02-03" },
      },
    };
    const occs = impl.expandItem(item, "start");
    // Jan 6, 13, 20, 27, Feb 3 → 5 occurrences
    assert.equal(occs.length, 5, `Expected 5 occurrences until Feb 3, got ${occs.length}`);
    return snap(occs);
  });

  forBoth("weekly — weekdays, Mon+Fri, 4 occurrences", (impl) => {
    const item = {
      id: "w4",
      title: "Mon & Fri standup",
      start: BASE_START,
      end: BASE_END,
      recurrence: {
        unit: "week",
        interval: 1,
        weekdays: [1, 5],          // Mon=1, Fri=5
        end: { type: "after", count: 4 },
      },
    };
    const occs = impl.expandItem(item, "start");
    assert.equal(occs.length, 4);
    return snap(occs);
  });

  // ── Monthly recurrence ────────────────────────────────────────────────────

  forBoth("monthly — every month, 6 occurrences", (impl) => {
    const item = {
      id: "m1",
      title: "Monthly review",
      start: BASE_START,
      end: BASE_END,
      recurrence: { unit: "month", interval: 1, end: { type: "after", count: 6 } },
    };
    const occs = impl.expandItem(item, "start");
    assert.equal(occs.length, 6);
    return snap(occs);
  });

  forBoth("monthly — every 3 months, until end date", (impl) => {
    const item = {
      id: "m2",
      title: "Quarterly check-in",
      start: BASE_START,
      end: BASE_END,
      recurrence: {
        unit: "month",
        interval: 3,
        end: { type: "on", date: "2026-01-06" },
      },
    };
    const occs = impl.expandItem(item, "start");
    // Jan 6 2025, Apr 6, Jul 6, Oct 6, Jan 6 2026 → 5
    assert.equal(occs.length, 5, `Expected 5 quarterly occurrences, got ${occs.length}`);
    return snap(occs);
  });

  forBoth("monthly task recurrence on due field", (impl) => {
    const item = {
      id: "mt1",
      title: "Monthly report",
      due: BASE_START,
      recurrence: { unit: "month", interval: 1, end: { type: "after", count: 4 } },
    };
    const occs = impl.expandItem(item, "due");
    assert.equal(occs.length, 4);
    return snap(occs);
  });

  // ── Yearly recurrence ─────────────────────────────────────────────────────

  forBoth("yearly — every year, 3 occurrences", (impl) => {
    const item = {
      id: "y1",
      title: "Annual review",
      start: BASE_START,
      end: BASE_END,
      recurrence: { unit: "year", interval: 1, end: { type: "after", count: 3 } },
    };
    const occs = impl.expandItem(item, "start");
    assert.equal(occs.length, 3);
    return snap(occs);
  });

  forBoth("yearly — until end date", (impl) => {
    const item = {
      id: "y2",
      title: "Annual gala",
      start: BASE_START,
      end: BASE_END,
      recurrence: {
        unit: "year",
        interval: 1,
        end: { type: "on", date: "2027-01-06" },
      },
    };
    const occs = impl.expandItem(item, "start");
    // 2025-01-06, 2026-01-06, 2027-01-06 → 3
    assert.equal(occs.length, 3);
    return snap(occs);
  });

  // ── Duration preserved on occurrences ─────────────────────────────────────

  forBoth("event duration is preserved on all occurrences", (impl) => {
    const item = {
      id: "dur1",
      title: "90-min slot",
      start: BASE_START,
      end: "2025-01-06T10:30:00.000Z", // 90 min
      recurrence: { unit: "week", interval: 1, end: { type: "after", count: 3 } },
    };
    const occs = impl.expandItem(item, "start");
    return occs.map((o) => {
      const durMin = dayjsLib(o.end).diff(dayjsLib(o.start), "minute");
      return { occIndex: o._occIndex, durMin };
    });
  });

  // ── Per-occurrence edits (scope: this) ────────────────────────────────────

  forBoth("edit this occurrence — stores exception, other occurrences unchanged", (impl) => {
    const base = {
      id: "e-edit",
      title: "Original title",
      start: BASE_START,
      end: BASE_END,
      recurrence: { unit: "week", interval: 1, end: { type: "after", count: 4 } },
    };
    const col = makeCollection([base]);

    // Edit occurrence #2
    const occId = impl.makeOccurrenceId("e-edit", 2);
    impl.applyOccurrencePatch(col, occId, { title: "Modified occ 2" }, "this");

    const stored = col.items[0];
    return {
      exceptions: stored.exceptions,
      deletedOccurrences: stored.deletedOccurrences,
      baseTitle: stored.title,
    };
  });

  forBoth("edit this occurrence — exception is merged with existing patch", (impl) => {
    const base = {
      id: "e-merge",
      title: "Base",
      start: BASE_START,
      end: BASE_END,
      recurrence: { unit: "week", interval: 1, end: { type: "after", count: 3 } },
      exceptions: { 1: { title: "First patch" } },
    };
    const col = makeCollection([base]);
    const occId = impl.makeOccurrenceId("e-merge", 1);
    impl.applyOccurrencePatch(col, occId, { notes: "Added notes" }, "this");

    return col.items[0].exceptions;
  });

  forBoth("edit all occurrences — rewrites base item directly", (impl) => {
    const base = {
      id: "e-all",
      title: "Original",
      start: BASE_START,
      end: BASE_END,
      recurrence: { unit: "week", interval: 1, end: { type: "after", count: 3 } },
    };
    const col = makeCollection([base]);
    const occId = impl.makeOccurrenceId("e-all", 1);
    impl.applyOccurrencePatch(col, occId, { title: "Updated all" }, "all");

    return { title: col.items[0].title };
  });

  // ── Per-occurrence deletes (scope: this) ──────────────────────────────────

  forBoth("delete this occurrence — adds index to deletedOccurrences", (impl) => {
    const base = {
      id: "d-this",
      title: "Deletable",
      start: BASE_START,
      end: BASE_END,
      recurrence: { unit: "week", interval: 1, end: { type: "after", count: 5 } },
    };
    const col = makeCollection([base]);
    const occId = impl.makeOccurrenceId("d-this", 2);
    impl.applyOccurrenceDelete(col, occId, "this");

    return {
      deletedOccurrences: col.items[0].deletedOccurrences,
      itemCount: col.items.length,
    };
  });

  forBoth("delete this occurrence — deleted occ is filtered from expansion", (impl) => {
    const base = {
      id: "d-expand",
      title: "Series",
      start: BASE_START,
      end: BASE_END,
      recurrence: { unit: "week", interval: 1, end: { type: "after", count: 5 } },
      deletedOccurrences: [1],
    };
    const occs = impl.expandItem(base, "start");
    // occ #1 deleted → 4 visible
    assert.equal(occs.length, 4, `Expected 4 after deletion, got ${occs.length}`);
    return snap(occs).map((o) => o._occIndex);
  });

  forBoth("delete all occurrences — removes base item from collection", (impl) => {
    const base = {
      id: "d-all",
      title: "Removable",
      start: BASE_START,
      end: BASE_END,
      recurrence: { unit: "week", interval: 1, end: { type: "after", count: 3 } },
    };
    const col = makeCollection([base]);
    const occId = impl.makeOccurrenceId("d-all", 0);
    impl.applyOccurrenceDelete(col, occId, "all");

    return { itemCount: col.items.length };
  });

  forBoth("delete non-occurrence id (plain item) — removes item directly", (impl) => {
    const item = { id: "plain-del", title: "Plain" };
    const col = makeCollection([item]);
    impl.applyOccurrenceDelete(col, "plain-del", "this");
    return { itemCount: col.items.length };
  });

  // ── Exception overrides dateField on expansion ────────────────────────────

  forBoth("exception can override the start date of a specific occurrence", (impl) => {
    const rescheduled = "2025-01-20T14:00:00.000Z";
    const base = {
      id: "exc-date",
      title: "Rescheduled occ",
      start: BASE_START,
      end: BASE_END,
      recurrence: { unit: "week", interval: 1, end: { type: "after", count: 3 } },
      exceptions: { 1: { start: rescheduled } },
    };
    const occs = impl.expandItem(base, "start");
    return occs.map((o) => ({ idx: o._occIndex, start: o.start }));
  });

  // ── expandCollection ──────────────────────────────────────────────────────

  forBoth("expandCollection flattens mixed recurring+plain items", (impl) => {
    const items = [
      {
        id: "col-r",
        title: "Recurring",
        start: BASE_START,
        end: BASE_END,
        recurrence: { unit: "week", interval: 1, end: { type: "after", count: 3 } },
      },
      { id: "col-p", title: "Plain", start: BASE_START },
    ];
    const expanded = impl.expandCollection(items, "start");
    // 3 recurring + 1 plain = 4
    assert.equal(expanded.length, 4);
    return snap(expanded);
  });

  // ── summarizeRecurrence ───────────────────────────────────────────────────

  forBoth("summarizeRecurrence — null rule", (impl) =>
    impl.summarizeRecurrence(null)
  );

  forBoth("summarizeRecurrence — every week", (impl) =>
    impl.summarizeRecurrence({ unit: "week", interval: 1 })
  );

  forBoth("summarizeRecurrence — every 2 weeks on Mon, Wed", (impl) =>
    impl.summarizeRecurrence({ unit: "week", interval: 2, weekdays: [1, 3] })
  );

  forBoth("summarizeRecurrence — every month, 6 times", (impl) =>
    impl.summarizeRecurrence({ unit: "month", interval: 1, end: { type: "after", count: 6 } })
  );

  forBoth("summarizeRecurrence — every year until date", (impl) =>
    impl.summarizeRecurrence({ unit: "year", interval: 1, end: { type: "on", date: "2028-01-06" } })
  );

  forBoth("summarizeRecurrence — every day, interval 1", (impl) =>
    impl.summarizeRecurrence({ unit: "day", interval: 1 })
  );

  forBoth("summarizeRecurrence — every 3 days", (impl) =>
    impl.summarizeRecurrence({ unit: "day", interval: 3 })
  );
});
