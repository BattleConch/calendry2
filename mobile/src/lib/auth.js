import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import * as SecureStore from "expo-secure-store";
import { api, formatApiError } from "./api";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = checking, false = anon, obj = user
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("calendry.token");
      if (!token) {
        setUser(false);
        return;
      }
      const { data } = await api.get("/auth/me");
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
      if (data.token) await SecureStore.setItemAsync("calendry.token", data.token);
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
      if (data.token) await SecureStore.setItemAsync("calendry.token", data.token);
      setUser({ id: data.id, email: data.email, name: data.name });
      return true;
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
      return false;
    }
  };

  // Called by AuthScreen after expo-auth-session delivers a Google access token.
  // Sends the token to the backend, which verifies it with Google's userinfo
  // endpoint and either creates a new account or finds the existing one.
  const loginWithGoogle = async (accessToken) => {
    setError("");
    try {
      const { data } = await api.post("/auth/google", { access_token: accessToken });
      if (data.token) await SecureStore.setItemAsync("calendry.token", data.token);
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
    await SecureStore.deleteItemAsync("calendry.token");
    setUser(false);
  };

  return (
    <AuthCtx.Provider value={{ user, error, setError, login, register, loginWithGoogle, logout, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
