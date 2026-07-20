import React, { useMemo, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, Modal, TextInput, ScrollView } from "react-native";
import Animated, { FadeIn, Layout, SlideInDown } from "react-native-reanimated";
import { colors, fonts, radii } from "../lib/theme";
import { useAuth } from "../lib/auth";
import { useCollection } from "../lib/store";
import { useTagsCtx } from "../lib/tags";
import { dayjs } from "../lib/dates";
import { haptic } from "../lib/haptics";
import TagFilterBar from "../components/TagFilterBar";
import EmptyState from "../components/EmptyState";
import TagChip from "../components/TagChip";
import PrimaryButton from "../components/PrimaryButton";

export default function NotesScreen() {
  const { user } = useAuth();
  const notes = useCollection(user?.id, "notes");
  const { tags, getTag } = useTagsCtx();
  const [selectedTags, setSelectedTags] = useState([]);
  const [modalItem, setModalItem] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tagId, setTagId] = useState(null);

  const filtered = useMemo(() => {
    const list = selectedTags.length ? notes.items.filter((n) => selectedTags.includes(n.tagId)) : notes.items;
    return [...list].sort((a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf());
  }, [notes.items, selectedTags]);

  const toggleTag = (id) => setSelectedTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const openNew = () => {
    haptic.medium();
    setModalItem(null); setTitle(""); setBody(""); setTagId(null); setModalOpen(true);
  };
  const openEdit = (n) => {
    haptic.light();
    setModalItem(n); setTitle(n.title || ""); setBody(n.body || ""); setTagId(n.tagId || null); setModalOpen(true);
  };

  const save = () => {
    if (!title.trim()) return;
    const payload = { title: title.trim(), body, tagId };
    if (modalItem) notes.update(modalItem.id, payload);
    else notes.add(payload);
    setModalOpen(false);
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Notes</Text>
      <TagFilterBar tags={tags} selected={selectedTags} onToggle={toggleTag} />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        ListEmptyComponent={<EmptyState label="No notes yet — tap + to add one." />}
        renderItem={({ item }) => (
          <Animated.View entering={FadeIn} layout={Layout.springify()}>
            <Pressable style={styles.card} onPress={() => openEdit(item)}>
              <Text style={styles.title}>{item.title}</Text>
              {!!item.body && <Text style={styles.body} numberOfLines={3}>{item.body}</Text>}
              {!!getTag(item) && <TagChip tag={getTag(item)} small />}
            </Pressable>
          </Animated.View>
        )}
      />
      <Pressable style={styles.fab} onPress={openNew}>
        <Text style={styles.fabText}>+</Text>
      </Pressable>

      <Modal visible={modalOpen} transparent animationType="fade" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.backdrop}>
          <Animated.View entering={SlideInDown.springify().damping(16)} style={styles.sheet}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.sheetHeading}>{modalItem ? "Edit note" : "New note"}</Text>
              <TextInput placeholder="Title" placeholderTextColor={colors.textMuted} value={title} onChangeText={setTitle} style={styles.input} autoFocus />
              <TextInput
                placeholder="Write something..."
                placeholderTextColor={colors.textMuted}
                value={body}
                onChangeText={setBody}
                style={[styles.input, { minHeight: 120 }]}
                multiline
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {tags.map((t) => (
                    <TagChip
                      key={t.id}
                      tag={t}
                      selected={tagId === t.id}
                      onPress={() => {
                        haptic.selection();
                        setTagId(tagId === t.id ? null : t.id);
                      }}
                    />
                  ))}
                </View>
              </ScrollView>
              <PrimaryButton title="Save" onPress={save} hapticStyle="success" />
              {modalItem && (
                <PrimaryButton
                  title="Delete"
                  variant="secondary"
                  onPress={() => { notes.remove(modalItem.id); setModalOpen(false); }}
                  hapticStyle="warning"
                  style={{ marginTop: 10 }}
                />
              )}
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setModalOpen(false)} style={{ marginTop: 10, marginBottom: 24 }} />
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.appBg },
  heading: { fontFamily: fonts.heading, fontSize: 28, color: colors.textPrimary, paddingHorizontal: 16, paddingTop: 18 },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: colors.hairline, gap: 8 },
  title: { fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.textPrimary },
  body: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  fab: {
    position: "absolute", right: 22, bottom: 28, width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.today, alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
  },
  fabText: { color: colors.appBg, fontSize: 28, fontFamily: fonts.body, marginTop: -2 },
  backdrop: { flex: 1, backgroundColor: "rgba(74,63,53,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.appBg, borderTopLeftRadius: radii.modal, borderTopRightRadius: radii.modal, padding: 24, maxHeight: "88%" },
  sheetHeading: { fontFamily: fonts.heading, fontSize: 24, color: colors.textPrimary, marginBottom: 16 },
  input: {
    fontFamily: fonts.body, fontSize: 15, color: colors.textPrimary, backgroundColor: colors.surface,
    borderRadius: radii.card, borderWidth: 1, borderColor: colors.hairline, padding: 12, marginBottom: 16,
  },
});
