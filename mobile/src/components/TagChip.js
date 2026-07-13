import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { colors, fonts } from "../lib/theme";

function withAlpha(hex, alpha) {
  if (!hex) return hex;
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export default function TagChip({ tag, selected, onPress, small }) {
  if (!tag) return null;
  const bg = withAlpha(tag.color, selected === false ? 0.12 : 0.18);
  const content = (
    <View
      style={[
        styles.chip,
        small && styles.chipSmall,
        { backgroundColor: bg, borderColor: selected ? tag.color : "transparent" },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: tag.color }]} />
      <Text style={[styles.label, { color: tag.color }, small && styles.labelSmall]}>{tag.label}</Text>
    </View>
  );
  if (!onPress) return content;
  return <Pressable onPress={onPress}>{content}</Pressable>;
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.5,
    gap: 6,
  },
  chipSmall: { paddingHorizontal: 8, paddingVertical: 3 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 13 },
  labelSmall: { fontSize: 11 },
});
