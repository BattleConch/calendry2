// Per-user calendar sync, distinct from the web app's single-owner Google
// Calendar connector (see backend/google_calendar.py): every mobile device
// authorizes its *own* Google account via OAuth, or hands events to the
// device's native EventKit calendar on iOS. "None" is a pure no-op, matching
// today's app-only default. The chosen mode is stored server-side per user
// (kind "settings") so it's remembered across reinstalls/devices.
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import * as SecureStore from "expo-secure-store";
import * as Calendar from "expo-calendar";
import { Platform } from "react-native";
import { api } from "./api";

WebBrowser.maybeCompleteAuthSession();

export const SYNC_MODES = ["none", "google", "apple"];

const GOOGLE_TOKEN_KEY = "calendry.google.accessToken";
const GOOGLE_DISCOVERY = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
  revocationEndpoint: "https://oauth2.googleapis.com/revoke",
};

// Calendry doesn't ship a bundled Google OAuth client (that requires the
// project owner to register their own app in Google Cloud Console and supply
// a client id per-platform). Rather than hardcode a nonexistent credential,
// we read it from env/extra and fail with a clear, actionable message if
// it's missing, instead of a confusing OAuth error deep-link.
export function getGoogleClientId() {
  return process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || null;
}

export async function getSyncMode(userId) {
  try {
    const { data } = await api.get("/settings");
    const row = data.find((d) => d.id === "sync");
    return row?.mode || "none";
  } catch {
    return "none";
  }
}

export async function setSyncMode(mode) {
  await api.put("/settings/sync", { mode }).catch(async (e) => {
    if (e.response?.status === 404) {
      await api.post("/settings", { id: "sync", mode });
    } else {
      throw e;
    }
  });
}

export function useGoogleAuthRequest() {
  const clientId = getGoogleClientId();
  const redirectUri = AuthSession.makeRedirectUri({ scheme: "calendry" });
  return AuthSession.useAuthRequest(
    {
      clientId: clientId || "missing-client-id",
      scopes: ["https://www.googleapis.com/auth/calendar.events", "openid", "email"],
      redirectUri,
      responseType: AuthSession.ResponseType.Token,
    },
    GOOGLE_DISCOVERY,
  );
}

export async function saveGoogleToken(accessToken) {
  await SecureStore.setItemAsync(GOOGLE_TOKEN_KEY, accessToken);
}

export async function getGoogleToken() {
  return SecureStore.getItemAsync(GOOGLE_TOKEN_KEY);
}

export async function clearGoogleToken() {
  await SecureStore.deleteItemAsync(GOOGLE_TOKEN_KEY);
}

// Pushes app events without a googleEventId to the user's own Google
// Calendar using their personal OAuth token (never the shared web connector).
export async function syncEventsToGoogle(events) {
  const token = await getGoogleToken();
  if (!token) throw new Error("Not connected to Google Calendar");
  const pushed = [];
  for (const ev of events) {
    if (ev.googleEventId) continue;
    const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        summary: ev.title || "Untitled",
        description: ev.description || "",
        start: { dateTime: ev.start },
        end: { dateTime: ev.end },
      }),
    });
    if (res.ok) {
      const json = await res.json();
      pushed.push({ localId: ev.id, googleEventId: json.id });
    }
  }
  return pushed;
}

export async function requestAppleCalendarAccess() {
  if (Platform.OS !== "ios") throw new Error("Apple Calendar sync is only available on iOS");
  const { status } = await Calendar.requestCalendarPermissionsAsync();
  if (status !== "granted") throw new Error("Calendar access was not granted");
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  let target = calendars.find((c) => c.allowsModifications && c.source?.name === "Default") || calendars.find((c) => c.allowsModifications);
  if (!target) {
    const defaultCalendarSource =
      Platform.OS === "ios" ? await Calendar.getDefaultCalendarAsync() : null;
    return defaultCalendarSource;
  }
  return target;
}

// Mirrors app events into the device's native calendar (EventKit on iOS).
// Only pushes events that don't yet have a stored appleEventId; local ids are
// returned so the caller can persist the mapping on the app item.
export async function syncEventsToApple(events) {
  const calendar = await requestAppleCalendarAccess();
  if (!calendar) throw new Error("No writable calendar found on this device");
  const pushed = [];
  for (const ev of events) {
    if (ev.appleEventId) continue;
    const appleEventId = await Calendar.createEventAsync(calendar.id, {
      title: ev.title || "Untitled",
      notes: ev.description || "",
      startDate: new Date(ev.start),
      endDate: new Date(ev.end),
      timeZone: undefined,
    });
    pushed.push({ localId: ev.id, appleEventId });
  }
  return pushed;
}
