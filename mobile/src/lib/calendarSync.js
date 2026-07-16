// Per-user sync preference (none/google/apple), stored server-side (kind
// "settings") so it's remembered across reinstalls/devices.
//
// Google Calendar sync deliberately reuses the SAME backend bridge the web
// app uses (see backend/server.py: /integrations/google-calendar/*), which
// talks to Google via Replit's managed Google Calendar connector — already
// authorized for this Repl, no OAuth client id, secret, or Google Cloud
// Console setup required. That connector is one Google account per Repl
// (see backend for the owner gate), so only the designated owner account can
// use Google sync; everyone else sees a clear explanation instead of a
// dead-end OAuth prompt. Apple Calendar sync is unrelated to this and always
// available on iOS: it hands events straight to the device's own EventKit
// calendar, no account/connector involved.
import * as Calendar from "expo-calendar";
import { Platform } from "react-native";
import { api } from "./api";

export const SYNC_MODES = ["none", "google", "apple"];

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

// Reports whether *this* logged-in user can use Google Calendar sync
// (they're the Repl's designated calendar owner account) and whether the
// connector itself is authorized. No client id or token of our own needed —
// Replit's connector already holds the credentials.
export async function getGoogleSyncStatus() {
  try {
    const { data } = await api.get("/integrations/google-calendar/status");
    return { owner: !!data.owner, connected: !!data.connected };
  } catch {
    return { owner: false, connected: false };
  }
}

// Pushes app events without a googleEventId to Google Calendar and pulls
// back anything new on the Google side, via the backend bridge. Returns
// { pushed, pulled, failed } for the caller to merge into local storage.
export async function syncEventsToGoogle(events) {
  try {
    const { data } = await api.post("/integrations/google-calendar/sync", {
      events: events.map((ev) => ({
        id: ev.id,
        title: ev.title || "Untitled",
        start: ev.start,
        end: ev.end,
        description: ev.description || "",
        googleEventId: ev.googleEventId || null,
      })),
    });
    return data;
  } catch (e) {
    if (e.response?.status === 403) {
      throw new Error("Google Calendar sync is only available to this project's designated Google account owner.");
    }
    if (e.response?.status === 409) {
      throw new Error("Google Calendar isn't connected to this Repl yet. Ask the project owner to connect it under Integrations.");
    }
    throw new Error(e.response?.data?.detail || "Could not reach Google Calendar sync.");
  }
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
