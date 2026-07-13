// Per-user collection store for events, tasks, notes, tags, settings — mirrors
// frontend/src/lib/store.js. The backend API is the source of truth; a small
// AsyncStorage cache keeps the UI snappy across app relaunches / brief
// network blips.
import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "./api";

const KEY = (userId, kind) => `calendry.v1.${userId || "anon"}.${kind}`;

async function readCache(userId, kind) {
  try {
    const raw = await AsyncStorage.getItem(KEY(userId, kind));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
function writeCache(userId, kind, list) {
  AsyncStorage.setItem(KEY(userId, kind), JSON.stringify(list)).catch(() => {});
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function useCollection(userId, kind) {
  const [items, setItemsState] = useState([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    if (!userId || !kind) {
      setItemsState([]);
      return;
    }
    let cancelled = false;
    readCache(userId, kind).then((cached) => {
      if (!cancelled) setItemsState(cached);
    });
    api
      .get(`/${kind}`)
      .then(({ data }) => {
        if (cancelled) return;
        setItemsState(data);
        writeCache(userId, kind, data);
      })
      .catch(() => {
        // Offline / server unreachable: keep serving the cached copy.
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
      api.post(`/${kind}`, withId).catch(() => {});
      return withId;
    },
    [save, kind],
  );

  const update = useCallback(
    (id, patch) => {
      save((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      api.put(`/${kind}/${id}`, patch).catch(() => {});
    },
    [save, kind],
  );

  const remove = useCallback(
    (id) => {
      save((prev) => prev.filter((x) => x.id !== id));
      api.delete(`/${kind}/${id}`).catch(() => {});
    },
    [save, kind],
  );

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

  return { items, add, update, remove, setItems };
}

export const DEFAULT_TAGS = [
  { id: "personal", label: "Personal", color: "#735E4F" },
  { id: "work", label: "Work", color: "#617A4D" },
  { id: "school", label: "School", color: "#A8734A" },
  { id: "health", label: "Health", color: "#8C7A33" },
];
