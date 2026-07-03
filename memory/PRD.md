# Calendry — Product Requirements Doc

## Original Problem Statement
Refer to the 3 reference images. Build a full-stack website centered around an all-in-one calendar app with the ability to track **events, tasks, and notes**. User priorities: this type of warm cream/beige layout, incredible transitions/animations, and aesthetics throughout the site.

## User Choices (from ask_human)
- Auth: **Simple JWT email/password**
- MongoDB persistence for events/tasks/notes: **No** — stored in **localStorage per user**. MongoDB used only for user accounts.
- Views: **Day + Week + Month**
- Extra features: keep it simple; focus on layout + animations + aesthetics

## Architecture
- Backend: FastAPI + MongoDB (users only) + JWT (httpOnly cookie + Bearer fallback), bcrypt hashing
- Frontend: React 19 + Tailwind + shadcn/ui + Framer Motion + dayjs
- Fonts: Fraunces (serif) + Outfit (sans)
- Palette: ivory/cream + clay-brown + olive accents (see `tailwind.config.js`)

## Personas
- **Individual makers / creatives** who want a warm, minimal, distraction-free planner.

## Core Requirements (static)
1. Auth: register / login / me / logout
2. Calendar with Day, Week, Month views
3. Create, edit, delete Events (title, date, start/end, description, tag, color)
4. Create, edit, delete, complete Tasks (title, due, priority, tag)
5. Create, edit, delete Notes (title, body, tag, color accent)
6. Left sidebar: Create menu, Upcoming events, Mini-month calendar
7. Right sidebar drawer: Tasks (with Pending/Completed/All filter) + Notes tabs
8. Warm cream/ivory aesthetic with hairline borders
9. Framer-motion powered transitions on view switching, modal open, tab underline, task check

## Implemented (2026-02)
- ✅ Full auth flow (register/login/logout/me) with bcrypt + JWT cookie + Bearer fallback
- ✅ Admin seeding on startup
- ✅ AuthPage (login/register) with animated split layout
- ✅ CalendarApp shell with top bar (brand, prev/next, tabs, view segments, right-drawer toggle, account)
- ✅ Left sidebar with animated Create dropdown, Upcoming list, Mini-month
- ✅ Right sidebar drawer with Tasks/Notes tabs and Pending/Completed/All filters
- ✅ Day, Week, Month calendar views with today indicator, hour grid, event chips
- ✅ Event/Task/Note modals with tag chips, color swatch picker, delete/save actions
- ✅ Full Tasks page and Notes page (grid) with animated entrance
- ✅ localStorage store per user for events/tasks/notes

## Backlog (P1 / P2)
- P1: Drag-to-create/resize events, all-day event support in modal, search bar (⌘K)
- P1: Backend persistence for events/tasks/notes with per-user documents
- P2: Recurring events (RRULE), reminders/notifications, dark mode
- P2: Shareable calendar links, iCal export, tag manager UI
- P2: Keyboard shortcuts overlay, command palette
