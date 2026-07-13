// Tag management, mirrored from frontend/src/lib/tags.jsx — color/label are
// resolved live from the tags collection so renaming/recoloring a tag updates
// every item that references it immediately.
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
    if (!uid || seededFor.current === uid) return;
    // The collection's own fetch effect races this one; wait a tick so we
    // seed off the server's actual (possibly non-empty) response rather than
    // an empty first render.
    seededFor.current = uid;
    const t = setTimeout(() => {
      if (col.items.length === 0) {
        col.setItems(DEFAULT_TAGS.map((t) => ({ ...t, createdAt: new Date().toISOString() })));
      }
    }, 800);
    return () => clearTimeout(t);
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
