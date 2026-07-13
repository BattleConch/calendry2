import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, Pressable } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { colors, fonts } from "../lib/theme";
import { useAuth } from "../lib/auth";
import PrimaryButton from "../components/PrimaryButton";

export default function AuthScreen() {
  const { login, register, error } = useAuth();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    if (mode === "login") await login(email.trim(), password);
    else await register(email.trim(), password, name.trim());
    setBusy(false);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Animated.View entering={FadeInUp.duration(500)} style={styles.card}>
        <Text style={styles.logo}>Calendry</Text>
        <Text style={styles.subtitle}>{mode === "login" ? "Welcome back" : "Create your account"}</Text>

        {mode === "register" && (
          <TextInput placeholder="Name" placeholderTextColor={colors.textMuted} value={name} onChangeText={setName} style={styles.input} />
        )}
        <TextInput
          placeholder="Email"
          placeholderTextColor={colors.textMuted}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input}
        />
        <TextInput
          placeholder="Password"
          placeholderTextColor={colors.textMuted}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          style={styles.input}
        />

        {!!error && <Text style={styles.error}>{error}</Text>}

        <PrimaryButton title={mode === "login" ? "Log in" : "Sign up"} onPress={submit} disabled={busy} style={{ marginTop: 8 }} />

        <Pressable onPress={() => setMode(mode === "login" ? "register" : "login")} style={{ marginTop: 18 }}>
          <Text style={styles.switchText}>
            {mode === "login" ? "New here? " : "Already have an account? "}
            <Text style={styles.switchLink}>{mode === "login" ? "Create an account" : "Log in"}</Text>
          </Text>
        </Pressable>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.appBg, justifyContent: "center", padding: 24 },
  card: { backgroundColor: colors.surface, borderRadius: 32, padding: 28, borderWidth: 1, borderColor: colors.hairline },
  logo: { fontFamily: fonts.headingSemibold, fontSize: 34, color: colors.textPrimary, textAlign: "center" },
  subtitle: { fontFamily: fonts.body, fontSize: 15, color: colors.textSecondary, textAlign: "center", marginTop: 6, marginBottom: 24 },
  input: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textPrimary,
    backgroundColor: colors.appBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.hairline,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  error: { color: "#A35C65", fontFamily: fonts.body, fontSize: 13, marginBottom: 8 },
  switchText: { textAlign: "center", fontFamily: fonts.body, color: colors.textSecondary, fontSize: 14 },
  switchLink: { color: colors.textPrimary, fontFamily: fonts.bodyMedium },
});
