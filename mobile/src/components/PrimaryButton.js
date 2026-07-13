import React from "react";
import { Pressable, Text, StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { colors, fonts, radii } from "../lib/theme";

export default function PrimaryButton({ title, onPress, variant = "primary", style, disabled }) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const isPrimary = variant === "primary";

  return (
    <Animated.View style={[animStyle, style]}>
      <Pressable
        disabled={disabled}
        onPressIn={() => (scale.value = withSpring(0.96, { damping: 14 }))}
        onPressOut={() => (scale.value = withSpring(1, { damping: 10 }))}
        onPress={onPress}
        style={[
          styles.base,
          isPrimary ? styles.primary : styles.secondary,
          disabled && { opacity: 0.5 },
        ]}
      >
        <Text style={[styles.text, isPrimary ? styles.textPrimary : styles.textSecondary]}>{title}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.pill,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: "center",
  },
  primary: { backgroundColor: colors.today },
  secondary: { backgroundColor: colors.appBg, borderWidth: 1, borderColor: colors.hairline },
  text: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  textPrimary: { color: colors.appBg },
  textSecondary: { color: colors.textPrimary },
});
