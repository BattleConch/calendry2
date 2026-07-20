import React, { useState, useEffect } from "react";
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, Pressable } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import Constants from "expo-constants";
import { colors, fonts } from "../lib/theme";
import { haptic } from "../lib/haptics";
import { useAuth } from "../lib/auth";
import PrimaryButton from "../components/PrimaryButton";

// Required so the in-app browser closes itself once the OAuth redirect lands
// back on the app (Expo proxy flow).
WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
const GOOGLE_DISCOVERY = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
  revocationEndpoint: "https://oauth2.googleapis.com/revoke",
};

export default function AuthScreen() {
  const { login, register, loginWithGoogle, error, setError } = useAuth();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  // expo-auth-session: implicit / token flow so the access_token comes back
  // directly without a server-side code exchange (no client secret needed).
  // useProxy routes the redirect through auth.expo.io, avoiding per-platform
  // redirect URI registration in Google Cloud Console during development.
  const redirectUri = AuthSession.makeRedirectUri({ useProxy: true });
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID || "",
      redirectUri,
      scopes: ["openid", "profile", "email"],
      responseType: AuthSession.ResponseType.Token,
    },
    GOOGLE_DISCOVERY,
  );

  // When Google redirects back after the user picks their account, exchange
  // the access_token with our backend to get a Calendry JWT.
  useEffect(() => {
    if (response?.type === "success") {
      const accessToken = response.params?.access_token;
      if (accessToken) {
        setBusy(true);
        loginWithGoogle(accessToken).finally(() => setBusy(false));
      }
    } else if (response?.type === "error") {
      setError(response.error?.message || "Google sign-in failed. Please try again.");
    }
  }, [response]);

  const submit = async () => {
    haptic.medium();
    setBusy(true);
    if (mode === "login") await login(email.trim(), password);
    else await register(email.trim(), password, name.trim());
    setBusy(false);
  };

  const handleGooglePress = () => {
    if (!GOOGLE_CLIENT_ID) {
      setError("Google sign-in is not configured for this app.");
      return;
    }
    haptic.medium();
    setError("");
    promptAsync({ useProxy: true });
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Animated.View entering={FadeInUp.duration(500)} style={styles.card}>
        <Text style={styles.logo}>Calendry</Text>
        <Text style={styles.subtitle}>{mode === "login" ? "Welcome back" : "Create your account"}</Text>

        {/* Google Sign-In */}
        <Pressable
          onPress={handleGooglePress}
          disabled={busy}
          style={({ pressed }) => [styles.googleBtn, pressed && { opacity: 0.75 }, busy && { opacity: 0.5 }]}
        >
          <GoogleIcon />
          <Text style={styles.googleBtnText}>Continue with Google</Text>
        </Pressable>

        {/* Divider */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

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

        <Pressable onPress={() => { haptic.light(); setMode(mode === "login" ? "register" : "login"); }} style={{ marginTop: 18 }}>
          <Text style={styles.switchText}>
            {mode === "login" ? "New here? " : "Already have an account? "}
            <Text style={styles.switchLink}>{mode === "login" ? "Create an account" : "Log in"}</Text>
          </Text>
        </Pressable>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

// Minimal inline Google "G" icon — no image asset or icon library needed.
function GoogleIcon() {
  return (
    <View style={styles.gIconWrap}>
      <Text style={styles.gIconText}>G</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.appBg, justifyContent: "center", padding: 24 },
  card: { backgroundColor: colors.surface, borderRadius: 32, padding: 28, borderWidth: 1, borderColor: colors.hairline },
  logo: { fontFamily: fonts.headingSemibold, fontSize: 34, color: colors.textPrimary, textAlign: "center" },
  subtitle: { fontFamily: fonts.body, fontSize: 15, color: colors.textSecondary, textAlign: "center", marginTop: 6, marginBottom: 20 },

  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: colors.appBg,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  googleBtnText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.textPrimary },
  gIconWrap: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#4285F4",
    alignItems: "center",
    justifyContent: "center",
  },
  gIconText: { color: "#fff", fontSize: 12, fontWeight: "700" },

  divider: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.hairline },
  dividerText: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },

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
