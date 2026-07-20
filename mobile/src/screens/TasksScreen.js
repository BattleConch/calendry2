import React, { useMemo, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet } from "react-native";
import Animated, { FadeIn, Layout } from "react-native-reanimated";
import { colors, fonts } from "../lib/theme";
import { useAuth } from "../lib/auth";
import { useCollection } from "../lib/store";
import { useTagsCtx } from "../lib/tags";
import { expandCollection, summarizeRecurrence, applyOccurrencePatch, applyOccurrenceDelete } from "../lib/recurrence";
import { dayjs } from "../lib/dates";
import { haptic } from "../lib/haptics";
import TagFilterBar from "../components/TagFilterBar";
import EmptyState from "../components/EmptyState";
import ItemModal from "../components/ItemModal";
import TagChip from "../components/TagChip";

export default function TasksScreen() {
  const { user } = useAuth();
  const tasks = useCollection(user?.id, "tasks");
  const { tags, getTag } = useTagsCtx();
  const [selectedTags, setSelectedTags] = useState([]);
  const [modalItem, setModalItem] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const occurrences = useMemo(() => expandCollection(tasks.items, "due"), [tasks.items]);
  const filtered = useMemo(() => {
    const list = selectedTags.length ? occurrences.filter((t) => selectedTags.includes(t.tagId)) : occurrences;
    return [...list].sort((a, b) => dayjs(a.due).valueOf() - dayjs(b.due).valueOf());
  }, [occurrences, selectedTags]);

  const toggleTag = (id) => setSelectedTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleDone = (item) => {
    // Completing feels like a win; unchecking is a lighter touch
    item.done ? haptic.light() : haptic.success();
    applyOccurrencePatch(tasks, item.id, { done: !item.done }, "this");
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Tasks</Text>
      <TagFilterBar tags={tags} selected={selectedTags} onToggle={toggleTag} />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        ListEmptyComponent={<EmptyState label="No tasks yet — tap + to add one." />}
        renderItem={({ item }) => (
          <Animated.View entering={FadeIn} layout={Layout.springify()} style={styles.row}>
            <Pressable
              onPress={() => toggleDone(item)}
              style={[styles.checkbox, item.done && styles.checkboxDone]}
            />
            <Pressable
              style={{ flex: 1 }}
              onPress={() => {
                haptic.light();
                setModalItem(item);
                setModalOpen(true);
              }}
            >
              <Text style={[styles.title, item.done && styles.titleDone]}>{item.title}</Text>
              <Text style={styles.meta}>
                {dayjs(item.due).format("ddd, MMM D · h:mm A")}
                {item._isRecurring ? " · ↻ " + summarizeRecurrence(item.recurrence) : ""}
              </Text>
              {!!getTag(item) && <TagChip tag={getTag(item)} small />}
            </Pressable>
          </Animated.View>
        )}
      />
      <Pressable
        style={styles.fab}
        onPress={() => {
          haptic.medium();
          setModalItem(null);
          setModalOpen(true);
        }}
      >
        <Text style={styles.fabText}>+</Text>
      </Pressable>
      <ItemModal
        visible={modalOpen}
        kind="tasks"
        initial={modalItem}
        onClose={() => setModalOpen(false)}
        onSave={(payload) => {
          if (modalItem) applyOccurrencePatch(tasks, modalItem.id, payload, "all");
          else tasks.add(payload);
          setModalOpen(false);
        }}
        onDelete={(id) => {
          applyOccurrenceDelete(tasks, id, "all");
          setModalOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.appBg },
  heading: { fontFamily: fonts.heading, fontSize: 28, color: colors.textPrimary, paddingHorizontal: 16, paddingTop: 18 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  checkbox: { width: 22, height: 22, borderRadius: 8, borderWidth: 2, borderColor: colors.dashed, marginTop: 2 },
  checkboxDone: { backgroundColor: colors.olive, borderColor: colors.olive },
  title: { fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.textPrimary, marginBottom: 4 },
  titleDone: { textDecorationLine: "line-through", color: colors.textMuted },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary, marginBottom: 6 },
  fab: {
    position: "absolute",
    right: 22,
    bottom: 28,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.today,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabText: { color: colors.appBg, fontSize: 28, fontFamily: fonts.body, marginTop: -2 },
});
