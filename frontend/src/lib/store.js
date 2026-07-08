// Per-user localStorage store for events, tasks, notes.
import { useCallback, useEffect, useState } from "react";

const KEY = (userId, kind) => `calendry.v1.${userId || "anon"}.${kind}`;

function read(userId, kind) {
  try {
    const raw = localStorage.getItem(KEY(userId, kind));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
function write(userId, kind, list) {
  localStorage.setItem(KEY(userId, kind), JSON.stringify(list));
}

// Exposed so callers that need to make a one-off decision based on whether a
// collection already has stored data (e.g. seeding defaults) can read
// directly from storage instead of relying on a hook's render-cycle state,
// which can be stale for a render or two right after `userId` changes.
export function readCollection(userId, kind) {
  return read(userId, kind);
}

export function useCollection(userId, kind) {
  const [items, setItems] = useState(() => read(userId, kind));

  useEffect(() => {
    setItems(read(userId, kind));
  }, [userId, kind]);

  const save = useCallback(
    (updater) => {
      setItems((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        write(userId, kind, next);
        return next;
      });
    },
    [userId, kind],
  );

  const add = useCallback(
    (item) => {
      const withId = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...item };
      save((prev) => [withId, ...prev]);
      return withId;
    },
    [save],
  );

  const update = useCallback(
    (id, patch) => {
      save((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    },
    [save],
  );

  const remove = useCallback(
    (id) => {
      save((prev) => prev.filter((x) => x.id !== id));
    },
    [save],
  );

  return { items, add, update, remove, setItems: save };
}

export const DEFAULT_TAGS = [
  { id: "personal", label: "Personal", color: "#735E4F" },
  { id: "work", label: "Work", color: "#617A4D" },
  { id: "school", label: "School", color: "#A8734A" },
  { id: "health", label: "Health", color: "#8C7A33" },
];

