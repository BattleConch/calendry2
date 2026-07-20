import React, { useMemo, useState } from "react";
import { View, Text, Pressable, FlatList, StyleSheet } from "react-native";
import Animated, { FadeIn, Layout } from "react-native-reanimated";
import { colors, fonts } from "../lib/theme";
import { useAuth } from "../lib/auth";
import { useCollection } from "../lib/store";
import { useTagsCtx } from "../lib/tags";
import { expandCollection, applyOccurrencePatch, applyOccurrenceDelete } from "../lib/recurrence";
import { dayjs } from "../lib/dates";
import { haptic } from "../lib/haptics";
import TagFilterBar from "../components/TagFilterBar";
import TagChip from "../components/TagChip";
import EmptyState from "../components/EmptyState";
import ItemModal from "../components/ItemModal";

const VIEWS = ["Day", "Week", "Month"];

export default function CalendarScreen() {
  const { user } = useAuth();
  const events = useCollection(user?.id, "events");
  const { tags, getTag } = useTagsCtx();
  const [view, setView] = useState("Month");
  const [cursor, setCursor] = useState(dayjs());
  const [selectedTags, setSelectedTags] = useState([]);
  const [modalItem, setModalItem] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const occurrences = useMemo(() => expandCollection(events.items, "start"), [events.items]);
  const filteredOcc = useMemo(
    () => (selectedTags.length ? occurrences.filter((e) => selectedTags.includes(e.tagId)) : occurrences),
    [occurrences, selectedTags],
  );

  const toggleTag = (id) => setSelectedTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const rangeStart = view === "Day" ? cursor.startOf("day") : view === "Week" ? cursor.startOf("week") : cursor.startOf("month").startOf("week");
  const rangeEnd = view === "Day" ? cursor.endOf("day") : view === "Week" ? cursor.endOf("week") : cursor.endOf("month").endOf("week");

  const days = useMemo(() => {
    const list = [];
    let d = rangeStart;
    while (d.isBefore(rangeEnd) || d.isSame(rangeEnd, "day")) {
      list.push(d);
      d = d.add(1, "day");
    }
    return list;
  }, [rangeStart, rangeEnd]);

  const eventsForDay = (day) => filteredOcc.filter((e) => dayjs(e.start).isSame(day, "day")).sort((a, b) => dayjs(a.start) - dayjs(b.start));

  const shiftCursor = (dir) => {
    haptic.selection();
    setCursor((c) => c.add(dir, view === "Day" ? "day" : view === "Week" ? "week" : "month"));
  };

  return (
    <View style={styles.screen}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>{cursor.format(view === "Month" ? "MMMM YYYY" : "MMM D, YYYY")}</Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Pressable onPress={() => shiftCursor(-1)} style={styles.navBtn}><Text style={styles.navText}>‹</Text></Pressable>
          <Pressable onPress={() => { haptic.light(); setCursor(dayjs()); }} style={styles.navBtn}><Text style={styles.navText}>•</Text></Pressable>
          <Pressable onPress={() => shiftCursor(1)} style={styles.navBtn}><Text style={styles.navText}>›</Text></Pressable>
        </View>
      </View>

      <View style={styles.segment}>
        {VIEWS.map((v) => (
          <Pressable
            key={v}
            onPress={() => {
              haptic.selection();
              setView(v);
            }}
            style={[styles.segmentItem, view === v && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, view === v && styles.segmentTextActive]}>{v}</Text>
          </Pressable>
        ))}
      </View>

      <TagFilterBar tags={tags} selected={selectedTags} onToggle={toggleTag} />

      {view === "Month" ? (
        <MonthGrid days={days} cursor={cursor} eventsForDay={eventsForDay} getTag={getTag}
          onDayPress={(d) => { setCursor(d); setView("Day"); }} />
      ) : (
        <FlatList
          data={days}
          keyExtractor={(d) => d.format("YYYY-MM-DD")}
          contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
          renderItem={({ item: day }) => (
            <View style={styles.daySection}>
              <Text style={[styles.dayLabel, day.isSame(dayjs(), "day") && styles.dayLabelToday]}>{day.format("ddd, MMM D")}</Text>
              {eventsForDay(day).length === 0 ? (
                <Text style={styles.noEvents}>No events</Text>
              ) : (
                eventsForDay(day).map((ev) => (
                  <Animated.View key={ev.id} entering={FadeIn} layout={Layout.springify()}>
                    <Pressable
                      style={styles.eventChip}
                      onPress={() => {
                        haptic.light();
                        setModalItem(ev);
                        setModalOpen(true);
                      }}
                    >
                      <View style={[styles.eventDot, { backgroundColor: getTag(ev)?.color || colors.brown }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.eventTitle}>
                          {ev.title}{ev._isRecurring ? " ↻" : ""}
                        </Text>
                        <Text style={styles.eventTime}>{dayjs(ev.start).format("h:mm A")} – {dayjs(ev.end).format("h:mm A")}</Text>
                      </View>
                    </Pressable>
                  </Animated.View>
                ))
              )}
            </View>
          )}
        />
      )}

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
        kind="events"
        initial={modalItem}
        onClose={() => setModalOpen(false)}
        onSave={(payload) => {
          if (modalItem) applyOccurrencePatch(events, modalItem.id, payload, "all");
          else events.add(payload);
          setModalOpen(false);
        }}
        onDelete={(id) => { applyOccurrenceDelete(events, id, "all"); setModalOpen(false); }}
      />
    </View>
  );
}

function MonthGrid({ days, cursor, eventsForDay, getTag, onDayPress }) {
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return (
    <View style={{ paddingHorizontal: 12, flex: 1 }}>
      <View style={styles.weekHeader}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <Text key={i} style={styles.weekHeaderText}>{d}</Text>
        ))}
      </View>
      <FlatList
        data={weeks}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={{ paddingBottom: 120 }}
        renderItem={({ item: week }) => (
          <View style={styles.weekRow}>
            {week.map((day) => {
              const inMonth = day.isSame(cursor, "month");
              const dayEvents = eventsForDay(day);
              return (
                <Pressable
                  key={day.format("YYYY-MM-DD")}
                  style={styles.dayCell}
                  onPress={() => {
                    haptic.selection();
                    onDayPress(day);
                  }}
                >
                  <View style={[styles.dayNumWrap, day.isSame(dayjs(), "day") && styles.dayNumWrapToday]}>
                    <Text style={[styles.dayNum, !inMonth && styles.dayNumMuted, day.isSame(dayjs(), "day") && styles.dayNumToday]}>
                      {day.date()}
                    </Text>
                  </View>
                  <View style={{ gap: 2, marginTop: 2 }}>
                    {dayEvents.slice(0, 3).map((ev) => (
                      <View key={ev.id} style={[styles.dot, { backgroundColor: getTag(ev)?.color || colors.brown }]} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.appBg },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingTop: 18 },
  heading: { fontFamily: fonts.heading, fontSize: 22, color: colors.textPrimary },
  navBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceHover, alignItems: "center", justifyContent: "center" },
  navText: { fontFamily: fonts.body, fontSize: 16, color: colors.textPrimary },
  segment: { flexDirection: "row", backgroundColor: colors.surfaceHover, borderRadius: 999, margin: 16, marginBottom: 0, padding: 4 },
  segmentItem: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: "center" },
  segmentActive: { backgroundColor: colors.surface },
  segmentText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textSecondary },
  segmentTextActive: { color: colors.textPrimary },
  daySection: { marginBottom: 18 },
  dayLabel: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 },
  dayLabelToday: { color: colors.today },
  noEvents: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  eventChip: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.surface, borderRadius: 16, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.hairline },
  eventDot: { width: 8, height: 8, borderRadius: 4 },
  eventTitle: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.textPrimary },
  eventTime: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  weekHeader: { flexDirection: "row" },
  weekHeaderText: { flex: 1, textAlign: "center", fontFamily: fonts.bodyMedium, fontSize: 11, color: colors.textSecondary, textTransform: "uppercase" },
  weekRow: { flexDirection: "row" },
  dayCell: { flex: 1, minHeight: 56, alignItems: "center", paddingTop: 6 },
  dayNumWrap: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  dayNumWrapToday: { backgroundColor: colors.today },
  dayNum: { fontFamily: fonts.heading, fontSize: 14, color: colors.textPrimary },
  dayNumMuted: { color: colors.textMuted },
  dayNumToday: { color: colors.appBg },
  dot: { width: 5, height: 5, borderRadius: 2.5, alignSelf: "center" },
  fab: {
    position: "absolute", right: 22, bottom: 28, width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.today, alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
  },
  fabText: { color: colors.appBg, fontSize: 28, fontFamily: fonts.body, marginTop: -2 },
});
