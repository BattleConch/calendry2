// Per-user collection store for events, tasks, notes, tags. The backend API
// is the source of truth (see backend/server.py's /api/{kind} endpoints);
// localStorage is kept only as a snappy/offline cache with the same shape it
// always had, so a slow or briefly-unreachable network doesn't blank the UI.
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { toast } from "sonner";

const KEY = (userId, kind) => `calendry.v1.${userId || "anon"}.${kind}`;

function readCache(userId, kind) {
  try {
    const raw = localStorage.getItem(KEY(userId, kind));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
function writeCache(userId, kind, list) {
  try {
    localStorage.setItem(KEY(userId, kind), JSON.stringify(list));
  } catch {
    /* ignore quota errors */
  }
}

// Exposed so callers that need to make a one-off decision based on whether a
// collection already has stored data (e.g. seeding defaults) can read
// directly from the cache instead of relying on a hook's render-cycle state,
// which can be stale for a render or two right after `userId` changes.
export function readCollection(userId, kind) {
  return readCache(userId, kind);
}

function makeId() {
  return crypto.randomUUID();
}

export function useCollection(userId, kind) {
  const [items, setItemsState] = useState(() => readCache(userId, kind));
  // Flips true once the initial server fetch has settled (success or
  // failure) for the current userId/kind. Callers that need to make a
  // one-off decision based on "is this collection actually empty" (e.g.
  // seeding default tags for a brand-new user) must wait for this — reading
  // the cache alone races with the fetch below: right after signup the
  // cache is empty, but so is the server, so a naive seed-then-persist can
  // get clobbered by this fetch's response landing a moment later.
  const [loaded, setLoaded] = useState(false);
  const loadedFor = useRef(null);

  useEffect(() => {
    if (!userId || !kind) {
      setItemsState([]);
      setLoaded(false);
      return;
    }
    // Show the cached copy immediately, then refresh from the server (the
    // source of truth) as soon as it responds.
    setItemsState(readCache(userId, kind));
    setLoaded(false);
    loadedFor.current = `${userId}:${kind}`;
    let cancelled = false;
    api
      .get(`/${kind}`)
      .then(({ data }) => {
        if (cancelled) return;
        setItemsState(data);
        writeCache(userId, kind, data);
        setLoaded(true);
      })
      .catch(() => {
        // Offline / server unreachable: keep serving the cached copy.
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, kind]);

  const save = useCallback(
    (updater) => {
      setItemsState((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        writeCache(userId, kind, next);
        return next;
      });
    },
    [userId, kind],
  );

  const add = useCallback(
    (item) => {
      const withId = { id: makeId(), createdAt: new Date().toISOString(), ...item };
      save((prev) => [withId, ...prev]);
      api.post(`/${kind}`, withId).catch(() => {
        toast.error("Couldn't save — check your connection and try again.");
      });
      return withId;
    },
    [save, kind],
  );

  const update = useCallback(
    (id, patch) => {
      save((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      api.put(`/${kind}/${id}`, patch).catch(() => {
        toast.error("Couldn't save — check your connection and try again.");
      });
    },
    [save, kind],
  );

  const remove = useCallback(
    (id) => {
      save((prev) => prev.filter((x) => x.id !== id));
      api.delete(`/${kind}/${id}`).catch(() => {
        toast.error("Couldn't delete — check your connection and try again.");
      });
    },
    [save, kind],
  );

  // Wholesale replace (e.g. tag seeding, bulk import/merge). Persists the
  // full resulting list to the server so it stays the source of truth.
  const setItems = useCallback(
    (updater) => {
      save((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        api.put(`/${kind}`, { items: next }).catch(() => {});
        return next;
      });
    },
    [save, kind],
  );

  return { items, add, update, remove, setItems, loaded };
}

export const DEFAULT_TAGS = [
  { id: "personal", label: "Personal", color: "#735E4F" },
  { id: "work", label: "Work", color: "#617A4D" },
  { id: "school", label: "School", color: "#A8734A" },
  { id: "health", label: "Health", color: "#8C7A33" },
];
