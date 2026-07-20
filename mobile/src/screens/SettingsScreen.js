import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, Alert, Platform } from "react-native";
import { colors, fonts } from "../lib/theme";
import { useAuth } from "../lib/auth";
import { useCollection } from "../lib/store";
import { haptic } from "../lib/haptics";
import PrimaryButton from "../components/PrimaryButton";
import {
  getSyncMode,
  setSyncMode as persistSyncMode,
  getGoogleSyncStatus,
  syncEventsToGoogle,
  syncEventsToApple,
} from "../lib/calendarSync";

const OPTIONS = [
  { key: "none", label: "None", desc: "Keep events app-only (default)." },
  { key: "google", label: "Google Calendar", desc: "Sync via this project's connected Google account." },
  { key: "apple", label: "Apple Calendar", desc: "Sync via this device's Calendar app.", iosOnly: true },
];

export default function SettingsScreen() {
  const { user, logout } = useAuth();
  const events = useCollection(user?.id, "events");
  const [mode, setMode] = useState("none");
  const [busy, setBusy] = useState(false);
  const [googleStatus, setGoogleStatus] = useState({ owner: false, connected: false });

  useEffect(() => {
    getSyncMode().then(setMode);
    getGoogleSyncStatus().then(setGoogleStatus);
  }, []);

  const choose = async (key) => {
    if (key === "apple" && Platform.OS !== "ios") {
      Alert.alert("iOS only", "Apple Calendar sync uses the device's Calendar app and is only available on iOS.");
      return;
    }
    if (key === "google") {
      if (!googleStatus.owner) {
        Alert.alert(
          "Not available for your account",
          "Google Calendar sync is connected to this project's single Google account (via Replit's Google Calendar integration), not per user. Only the designated owner account can use it.",
        );
        return;
      }
      if (!googleStatus.connected) {
        Alert.alert(
          "Google Calendar not connected",
          "The project owner needs to connect the Google Calendar integration for this Repl before sync can be used. No app changes are needed — this is a one-time authorization in the project's Integrations panel.",
        );
        return;
      }
    }
    haptic.selection();
    setMode(key);
    await persistSyncMode(key);
  };

  const syncNow = async () => {
    setBusy(true);
    try {
      if (mode === "google") {
        const { pushed, pulled, failed } = await syncEventsToGoogle(events.items);
        pushed.forEach((p) => events.update(p.localId, { googleEventId: p.googleEventId }));
        pulled.forEach((p) => events.add(p));
        const failedNote = failed?.length ? ` (${failed.length} failed)` : "";
        haptic.success();
        Alert.alert("Synced", `${pushed.length} pushed, ${pulled.length} pulled from Google Calendar.${failedNote}`);
      } else if (mode === "apple") {
        const pushed = await syncEventsToApple(events.items);
        pushed.forEach((p) => events.update(p.localId, { appleEventId: p.appleEventId }));
        haptic.success();
        Alert.alert("Synced", `${pushed.length} event(s) pushed to Apple Calendar.`);
      } else {
        Alert.alert("Nothing to sync", "Calendar sync is off.");
      }
    } catch (e) {
      haptic.warning();
      Alert.alert("Sync failed", e.message);
    }
    setBusy(false);
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Settings</Text>

      <Text style={styles.section}>Account</Text>
      <View style={styles.card}>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      <Text style={styles.section}>Calendar sync</Text>
      <View style={styles.card}>
        {OPTIONS.map((opt) => (
          <Pressable key={opt.key} style={styles.optionRow} onPress={() => choose(opt.key)}>
            <View style={[styles.radio, mode === opt.key && styles.radioActive]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.optionLabel}>{opt.label}</Text>
              <Text style={styles.optionDesc}>{opt.desc}</Text>
              {opt.key === "google" && !googleStatus.owner && (
                <Text style={styles.optionHint}>Only available to this project's Google account owner.</Text>
              )}
            </View>
          </Pressable>
        ))}
      </View>

      {mode !== "none" && (
        <PrimaryButton title={busy ? "Syncing..." : "Sync now"} onPress={syncNow} disabled={busy} style={{ marginHorizontal: 16, marginTop: 8 }} />
      )}

      <PrimaryButton title="Log out" variant="secondary" onPress={logout} hapticStyle="warning" style={{ marginHorizontal: 16, marginTop: 24 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.appBg },
  heading: { fontFamily: fonts.heading, fontSize: 28, color: colors.textPrimary, padding: 16 },
  section: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 1, marginHorizontal: 16, marginBottom: 8, marginTop: 8 },
  card: { backgroundColor: colors.surface, borderRadius: 18, marginHorizontal: 16, borderWidth: 1, borderColor: colors.hairline, padding: 12, gap: 4 },
  email: { fontFamily: fonts.body, fontSize: 14, color: colors.textPrimary, padding: 6 },
  optionRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 10, paddingHorizontal: 6 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.dashed, marginTop: 2 },
  radioActive: { borderColor: colors.olive, backgroundColor: colors.olive },
  optionLabel: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.textPrimary },
  optionDesc: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  optionHint: { fontFamily: fonts.body, fontSize: 11, color: colors.dashed, marginTop: 2, fontStyle: "italic" },
});
