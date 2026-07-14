---
name: Live-resolved tags & flexible item schema
description: Items store only tagId (color/label resolved live); backend item collections are schema-less, so new fields need no backend change.
---

- Items store only `tagId`; color/label resolved at render time via `useTagsCtx`. Seeding must read storage directly, not stale hook state.
- Backend's generic `/api/{kind}` item endpoints (`backend/server.py`) use Pydantic models with `extra="allow"` and store documents permissively — adding a new frontend-only field (e.g. task `links`, note `images`) needs zero backend changes, it just persists automatically.
- **Why:** confirmed when adding task links + note images — no backend model edits were needed, only frontend state/payload additions.
- Note images are stored as resized/compressed base64 data URLs directly on the note document (`frontend/src/lib/images.js`), not a separate object-storage integration — simplest option given the schema-less backend and no existing upload mechanism. Keep this pattern for any future "attach a file" feature unless images grow large enough to need real storage.
