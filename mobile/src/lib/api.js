import axios from "axios";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

export const API_BASE = `${Constants.expoConfig.extra.backendUrl}/api`;

export const api = axios.create({
  baseURL: API_BASE,
});

// The mobile client has no browser cookie jar, so it authenticates purely via
// a bearer token issued at login/register and kept in SecureStore.
api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync("calendry.token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function formatApiError(detail) {
  if (detail == null) return "Something went wrong. Please try again.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}
