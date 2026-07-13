import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, fonts } from "../lib/theme";

export default function EmptyState({ label }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 48, alignItems: "center" },
  text: { fontFamily: fonts.body, color: colors.textMuted, fontSize: 14 },
});
