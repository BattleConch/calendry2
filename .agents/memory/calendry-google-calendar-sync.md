---
name: Calendry Google Calendar sync
description: Design constraint for the Google Calendar connector integration in Calendry (web and mobile both use it).
---

The Replit Google Calendar connector token is authorized once per Repl (one Google account), not per app user — it is not naturally multi-tenant.

**Why:** Calendry has multiple app users (its own login system) sharing one Repl. An unscoped `/integrations/google-calendar/*` endpoint would let any authenticated app user read/write the same connected Google account's calendar — a cross-user data leak.

**How to apply:** Gate any Google Calendar sync/status endpoint to a single designated owner account (`GOOGLE_CALENDAR_OWNER_EMAIL`, falling back to `ADMIN_EMAIL`) and return 403/`{owner:false}` for everyone else. Don't assume a connector token is safe to expose to all authenticated users just because the connector itself is "connected".

Mobile Google Calendar sync reuses this same backend bridge (not its own per-device OAuth client) — this is the only way to get Google sync working without a project owner manually registering a Google Cloud OAuth app: Google doesn't allow a shared OAuth client id across arbitrary apps, so any per-device-OAuth design always re-introduces that manual setup step. Routing through the already-authorized connector sidesteps it entirely, at the cost of Google sync being owner-only on mobile too (same limitation as web).
