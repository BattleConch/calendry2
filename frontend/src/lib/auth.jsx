import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, formatApiError } from "./api";
import { readCollection } from "./store";

const AuthCtx = createContext(null);

const ITEM_KINDS = ["events", "tasks", "notes", "tags"];
const migratedFlag = (uid) => `calendry.migrated.${uid}`;

// One-time import of a user's pre-existing localStorage data into the
// backend database, run right after we know who's logged in. Guarded so it
// only ever fires once per browser per user, and the server independently
// refuses to import into a collection that already has data — so this is
// safe to call even if the guard flag is ever lost.
async function migrateLocalDataIfNeeded(uid) {
  if (!uid || localStorage.getItem(migratedFlag(uid))) return;
  try {
    const { data: counts } = await api.get("/sync/status");
    const serverHasData = ITEM_KINDS.some((k) => (counts[k] || 0) > 0);
    if (!serverHasData) {
      const payload = {};
      for (const kind of ITEM_KINDS) payload[kind] = readCollection(uid, kind);
      const hasLocalData = ITEM_KINDS.some((k) => payload[k].length > 0);
      if (hasLocalData) await api.post("/sync/import", payload);
    }
    localStorage.setItem(migratedFlag(uid), "1");
  } catch (_) {
    // Leave the flag unset so we retry on the next login/refresh.
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = checking, false = anon, obj = user
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      // Must finish (or fail) before we expose the user to the rest of the
      // app: components key `useCollection` fetches off `user.id`, and if
      // those fire before migration reads the local cache, an empty server
      // response can get written back over pre-existing local data.
      await migrateLocalDataIfNeeded(data.id);
      setUser(data);
    } catch (e) {
      setUser(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = async (email, password) => {
    setError("");
    try {
      const { data } = await api.post("/auth/login", { email, password });
      if (data.token) localStorage.setItem("calendry.token", data.token);
      await migrateLocalDataIfNeeded(data.id);
      setUser({ id: data.id, email: data.email, name: data.name });
      return true;
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
      return false;
    }
  };

  const register = async (email, password, name) => {
    setError("");
    try {
      const { data } = await api.post("/auth/register", { email, password, name });
      if (data.token) localStorage.setItem("calendry.token", data.token);
      await migrateLocalDataIfNeeded(data.id);
      setUser({ id: data.id, email: data.email, name: data.name });
      return true;
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
      return false;
    }
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (_) {
      /* ignore */
    }
    localStorage.removeItem("calendry.token");
    setUser(false);
  };

  return (
    <AuthCtx.Provider value={{ user, error, setError, login, register, logout, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
