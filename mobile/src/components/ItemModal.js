import React, { useEffect, useState } from "react";
import { Modal, View, Text, TextInput, ScrollView, Pressable, StyleSheet, Switch } from "react-native";
import Animated, { SlideInDown, SlideOutDown } from "react-native-reanimated";
import { colors, fonts, radii } from "../lib/theme";
import { dayjs } from "../lib/dates";
import { useTagsCtx } from "../lib/tags";
import { haptic } from "../lib/haptics";
import TagChip from "./TagChip";
import PrimaryButton from "./PrimaryButton";
import { RECUR_UNITS_LABELS } from "../lib/constants";

// Shared create/edit sheet for events and tasks. `kind` is "events" or
// "tasks"; events use start/end, tasks use a single due date.
export default function ItemModal({ visible, onClose, onSave, onDelete, kind, initial }) {
  const { tags } = useTagsCtx() || { tags: [] };
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(dayjs());
  const [tagId, setTagId] = useState(null);
  const [repeats, setRepeats] = useState(false);
  const [unit, setUnit] = useState("week");
  const [interval, setInterval] = useState("1");

  useEffect(() => {
    if (!visible) return;
    setTitle(initial?.title || "");
    setDescription(initial?.description || "");
    const dateField = kind === "tasks" ? "due" : "start";
    setDate(initial?.[dateField] ? dayjs(initial[dateField]) : dayjs());
    setTagId(initial?.tagId || null);
    setRepeats(!!initial?.recurrence);
    setUnit(initial?.recurrence?.unit || "week");
    setInterval(String(initial?.recurrence?.interval || 1));
  }, [visible, initial, kind]);

  const save = () => {
    if (!title.trim()) return;
    const dateField = kind === "tasks" ? "due" : "start";
    const payload = {
      title: title.trim(),
      description,
      tagId,
      [dateField]: date.toISOString(),
      recurrence: repeats ? { unit, interval: Math.max(1, Number(interval) || 1), end: { type: "never" } } : null,
    };
    if (kind === "events" && !initial?.end) {
      payload.end = date.add(1, "hour").toISOString();
    } else if (kind === "events" && initial?.end) {
      const dur = dayjs(initial.end).diff(dayjs(initial.start), "minute") || 60;
      payload.end = date.add(dur, "minute").toISOString();
    }
    onSave(payload);
  };

  const handleRepeatsToggle = (val) => {
    haptic.selection();
    setRepeats(val);
  };

  const handleStepDate = (delta, unit) => {
    haptic.light();
    setDate((d) => d.add(delta, unit));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View entering={SlideInDown.springify().damping(16)} exiting={SlideOutDown} style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.heading}>{initial ? "Edit" : "New"} {kind === "tasks" ? "task" : "event"}</Text>
            <TextInput
              placeholder="Title"
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={setTitle}
              style={styles.titleInput}
              autoFocus
            />
            <TextInput
              placeholder="Notes"
              placeholderTextColor={colors.textMuted}
              value={description}
              onChangeText={setDescription}
              style={styles.input}
              multiline
            />

            <Text style={styles.label}>Tag</Text>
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

            <Text style={styles.label}>{kind === "tasks" ? "Due" : "Starts"}</Text>
            <Text style={styles.dateText}>{date.format("ddd, MMM D · h:mm A")}</Text>
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
              {[-1, 1].map((delta) => (
                <Pressable
                  key={delta}
                  style={styles.stepBtn}
                  onPress={() => handleStepDate(delta, "day")}
                >
                  <Text style={styles.stepText}>{delta > 0 ? "+1 day" : "-1 day"}</Text>
                </Pressable>
              ))}
              {[-30, 30].map((delta) => (
                <Pressable
                  key={delta}
                  style={styles.stepBtn}
                  onPress={() => handleStepDate(delta, "minute")}
                >
                  <Text style={styles.stepText}>{delta > 0 ? "+30m" : "-30m"}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.rowBetween}>
              <Text style={styles.label}>Repeats</Text>
              <Switch value={repeats} onValueChange={handleRepeatsToggle} trackColor={{ true: colors.olive }} />
            </View>
            {repeats && (
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
                {Object.keys(RECUR_UNITS_LABELS).map((u) => (
                  <Pressable
                    key={u}
                    onPress={() => {
                      haptic.selection();
                      setUnit(u);
                    }}
                    style={[styles.unitPill, unit === u && styles.unitPillActive]}
                  >
                    <Text style={[styles.unitText, unit === u && styles.unitTextActive]}>{RECUR_UNITS_LABELS[u]}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <PrimaryButton title="Save" onPress={save} hapticStyle="success" style={{ marginTop: 8 }} />
            {initial && (
              <PrimaryButton
                title="Delete"
                variant="secondary"
                onPress={() => onDelete(initial.id)}
                hapticStyle="warning"
                style={{ marginTop: 10 }}
              />
            )}
            <PrimaryButton title="Cancel" variant="secondary" onPress={onClose} style={{ marginTop: 10, marginBottom: 24 }} />
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(74,63,53,0.35)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.appBg,
    borderTopLeftRadius: radii.modal,
    borderTopRightRadius: radii.modal,
    padding: 24,
    maxHeight: "88%",
  },
  heading: { fontFamily: fonts.heading, fontSize: 24, color: colors.textPrimary, marginBottom: 16 },
  titleInput: {
    fontFamily: fonts.heading,
    fontSize: 22,
    color: colors.textPrimary,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
    paddingVertical: 8,
    marginBottom: 16,
  },
  input: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    padding: 12,
    marginBottom: 16,
    minHeight: 60,
  },
  label: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 },
  dateText: { fontFamily: fonts.body, fontSize: 16, color: colors.textPrimary, marginBottom: 10 },
  stepBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.surfaceHover },
  stepText: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  unitPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.surfaceHover },
  unitPillActive: { backgroundColor: colors.today },
  unitText: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  unitTextActive: { color: colors.appBg },
});
