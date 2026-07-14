// Tag management: a per-user collection of tags (label + color) that events,
// tasks and notes reference by `tagId`. Because color/label are resolved live
// from this collection, renaming or recoloring a tag updates every item that
// uses it immediately — no stale copies.
import React, { createContext, useContext, useEffect, useRef } from "react";
import { useCollection, DEFAULT_TAGS } from "./store";
import { useAuth } from "./auth";

const TagsCtx = createContext(null);

export const TAG_PALETTE = [
  "#735E4F",
  "#617A4D",
  "#A8734A",
  "#8C7A33",
  "#3B82F6",
  "#E14C48",
  "#22A55B",
  "#EFC53F",
  "#EE7A2A",
  "#3FB8B8",
  "#7A78D6",
  "#D6438A",
  "#547A82",
  "#A35C65",
  "#7A5E7A",
  "#4A3F35",
];

export function TagsProvider({ children }) {
  const { user } = useAuth();
  const uid = user?.id;
  const col = useCollection(uid, "tags");
  const seededFor = useRef(null);

  useEffect(() => {
    // Wait for the collection's initial server fetch to settle before
    // deciding whether to seed. Checking the local cache alone races with
    // that fetch: right after signup the cache AND the server are both
    // empty, so a seed applied before the fetch resolves gets clobbered a
    // moment later when the (still-empty) server response lands and
    // overwrites local state — leaving a brand-new user with no tags at all.
    if (!uid || !col.loaded || seededFor.current === uid) return;
    seededFor.current = uid;
    if (col.items.length === 0) {
      col.setItems(DEFAULT_TAGS.map((t) => ({ ...t, createdAt: new Date().toISOString() })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, col.loaded, col.items.length]);

  const getTag = (item) => (item?.tagId ? col.items.find((t) => t.id === item.tagId) : null) || item?.tag || null;
  const getColor = (item) => getTag(item)?.color || item?.color || item?.tagColor || "#735E4F";
  const countUsage = (tagId, collections) =>
    collections.reduce((sum, list) => sum + list.filter((it) => it.tagId === tagId || it.tag?.id === tagId).length, 0);

  const value = {
    tags: col.items,
    addTag: col.add,
    updateTag: col.update,
    removeTag: col.remove,
    getTag,
    getColor,
    countUsage,
  };

  return <TagsCtx.Provider value={value}>{children}</TagsCtx.Provider>;
}

export const useTagsCtx = () => useContext(TagsCtx);
