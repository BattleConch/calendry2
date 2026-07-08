---
name: Calendry live tag resolution
description: Why Calendry's tags are resolved live from a shared collection instead of snapshotted onto each item, and a race condition to avoid when seeding defaults.
---

- Events/tasks/notes store only a `tagId` (nullable). Label/color are resolved at render time from a per-user `tags` collection via a `useTagsCtx()` context (`getTag(item)`, `getColor(item)`), instead of embedding a tag object/color snapshot on each item.
  **Why:** with snapshotting, renaming or recoloring a tag would not propagate to items already created with it. Live resolution keeps every event/task/note in sync automatically.
  **How to apply:** any new item type that can carry a tag should follow the same `tagId`-only pattern and use `getTag`/`getColor`, not its own embedded tag fields. Old `tag`/`color`/`tagColor` fields may still be read as a fallback for legacy data, but should never be written by new code.

- Race condition to avoid when seeding default data into a per-user localStorage-backed collection on first login: a "seed if empty" effect must not decide "empty" based on a hook's `items` state value, because that state can still be a stale snapshot (e.g. empty, from before the real `uid` was known) for a render or two after the user id becomes available. Two setState calls (the collection's own load-effect, and the seed-effect) can then race, and the seed can overwrite real data that was about to load.
  **Why:** discovered via code review after `uid` transitions (e.g. right after login) caused a real per-user tag list to occasionally get clobbered by freshly-seeded defaults.
  **How to apply:** when a seeding decision depends on "is this collection currently empty", read directly from the underlying storage (e.g. a `readCollection(userId, kind)` helper) rather than trusting the consuming hook's current render-cycle state.
