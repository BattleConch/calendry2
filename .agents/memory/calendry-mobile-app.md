---
name: Calendry mobile app (Expo)
description: Durable architectural decisions for the React Native/Expo companion app and its calendar sync design.
---

The mobile client can't share React Native-incompatible browser code (localStorage/cookies) with the web app, so shared logic (store, auth, tags, recurrence) is ported into RN-friendly equivalents (AsyncStorage/SecureStore) rather than imported directly — keep both copies in sync by hand when recurrence/tag behavior changes on either side.

**Auth:** mobile has no cookie jar, so it must be bearer-token-only via secure storage, unlike the web app which also sets an HttpOnly cookie.

**Generic per-user preference storage:** a backend collection kind used only for CRUD (e.g. holding one user's sync-mode preference) should be added to the generic `ITEM_KINDS` list *and* any model that mirrors that kind list (e.g. an import/migration schema) — adding a kind in one place but not the other breaks requests that iterate all kinds.

**Calendar sync architecture:** mobile sync is intentionally separate from the web app's single-owner Google Calendar connector (see calendry-google-calendar-sync.md), since that connector is one Google account per Repl. Each mobile device instead does its own per-user Google OAuth (needs the project owner's own Google Cloud OAuth client id — never a bundled/shared one) or native EventKit sync (iOS only). "None" is a no-op matching the app-only default.

**Expo dev workflow on Replit:** a Metro/Expo dev server can be fully healthy (bound, responding) while the workflow platform's `waitForPort` health check still reports it never opened — this is a known false negative for non-webview dev servers. Configure such workflows with `outputType: "console"` and no `waitForPort` rather than looping on restarts.
