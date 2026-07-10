---
name: Calendry dev setup
description: Same-origin proxy dev setup avoids CORS; API is source of truth for user data, localStorage is just a cache.
---

Same-origin proxy dev setup avoids CORS.

Server-side API is the source of truth for per-user data; localStorage is
only a cache, kept for snappy/offline UI behind the same hook interface it
always had.

**Why:** a native mobile client (separate task) needs a shared backend
instead of per-browser-only storage; keeping the existing store hook
interface stable avoided touching every UI call site.

**How to apply:** any one-time client→server data migration must complete
(await it) before exposing the authenticated user to the rest of the app —
if per-collection data fetches can start before migration reads the
pre-migration local snapshot, an empty server response can race ahead and
overwrite real local data before it's ever imported.
