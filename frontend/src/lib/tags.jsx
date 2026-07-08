// Tag management: a per-user collection of tags (label + color) that events,
// tasks and notes reference by `tagId`. Because color/label are resolved live
// from this collection, renaming or recoloring a tag updates every item that
// uses it immediately — no stale copies.
import React, { createContext, useContext, useEffect, useRef } from "react";
import { useCollection, readCollection, DEFAULT_TAGS } from "./store";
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
    if (!uid || seededFor.current === uid) return;
    seededFor.current = uid;
    // Read directly from storage rather than trusting `col.items` here: right
    // after `uid` changes, `col.items` can still hold a stale value from the
    // previous render (the collection's own load effect hasn't committed
    // yet), and seeding off that stale snapshot risked clobbering a real
    // per-user tag list that was about to load.
    if (readCollection(uid, "tags").length === 0) {
      col.setItems(DEFAULT_TAGS.map((t) => ({ ...t, createdAt: new Date().toISOString() })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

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
