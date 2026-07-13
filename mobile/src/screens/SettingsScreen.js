import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, Alert, Platform } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { colors, fonts } from "../lib/theme";
import { useAuth } from "../lib/auth";
import { useCollection } from "../lib/store";
import PrimaryButton from "../components/PrimaryButton";
import {
  getSyncMode,
  setSyncMode as persistSyncMode,
  useGoogleAuthRequest,
  saveGoogleToken,
  getGoogleToken,
  clearGoogleToken,
  syncEventsToGoogle,
  syncEventsToApple,
  getGoogleClientId,
} from "../lib/calendarSync";

const OPTIONS = [
  { key: "none", label: "None", desc: "Keep events app-only (default)." },
  { key: "google", label: "Google Calendar", desc: "Sync via your own Google account." },
  { key: "apple", label: "Apple Calendar", desc: "Sync via this device's Calendar app.", iosOnly: true },
];

export default function SettingsScreen() {
  const { user, logout } = useAuth();
  const events = useCollection(user?.id, "events");
  const [mode, setMode] = useState("none");
  const [busy, setBusy] = useState(false);
  const [request, response, promptAsync] = useGoogleAuthRequest();

  useEffect(() => {
    getSyncMode().then(setMode);
  }, []);

  useEffect(() => {
    if (response?.type === "success" && response.authentication?.accessToken) {
      saveGoogleToken(response.authentication.accessToken).then(() => choose("google"));
    }
  }, [response]);

  const choose = async (key) => {
    if (key === "apple" && Platform.OS !== "ios") {
      Alert.alert("iOS only", "Apple Calendar sync uses the device's Calendar app and is only available on iOS.");
      return;
    }
    if (key === "google") {
      const existing = await getGoogleToken();
      if (!existing) {
        if (!getGoogleClientId()) {
          Alert.alert(
            "Google sync not configured",
            "This build doesn't have a Google OAuth client id set (EXPO_PUBLIC_GOOGLE_CLIENT_ID). Ask the project owner to add one from Google Cloud Console before Google sync can be used.",
          );
          return;
        }
        promptAsync();
        return; // finishes in the response effect above
      }
    }
    setMode(key);
    await persistSyncMode(key);
    if (key === "none") await clearGoogleToken();
  };

  const syncNow = async () => {
    setBusy(true);
    try {
      if (mode === "google") {
        const pushed = await syncEventsToGoogle(events.items);
        pushed.forEach((p) => events.update(p.localId, { googleEventId: p.googleEventId }));
        Alert.alert("Synced", `${pushed.length} event(s) pushed to Google Calendar.`);
      } else if (mode === "apple") {
        const pushed = await syncEventsToApple(events.items);
        pushed.forEach((p) => events.update(p.localId, { appleEventId: p.appleEventId }));
        Alert.alert("Synced", `${pushed.length} event(s) pushed to Apple Calendar.`);
      } else {
        Alert.alert("Nothing to sync", "Calendar sync is off.");
      }
    } catch (e) {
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
            </View>
          </Pressable>
        ))}
      </View>

      {mode !== "none" && (
        <PrimaryButton title={busy ? "Syncing..." : "Sync now"} onPress={syncNow} disabled={busy} style={{ marginHorizontal: 16, marginTop: 8 }} />
      )}

      <PrimaryButton title="Log out" variant="secondary" onPress={logout} style={{ marginHorizontal: 16, marginTop: 24 }} />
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
});
