import React from "react";
import { ScrollView, View } from "react-native";
import TagChip from "./TagChip";

// Multi-select tag filter row shared by Tasks/Notes/Calendar list views.
export default function TagFilterBar({ tags, selected, onToggle }) {
  if (!tags?.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingVertical: 10 }}>
      <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16 }}>
        {tags.map((t) => (
          <TagChip key={t.id} tag={t} small selected={selected.includes(t.id)} onPress={() => onToggle(t.id)} />
        ))}
      </View>
    </ScrollView>
  );
}
