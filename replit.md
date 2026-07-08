# Calendry

A warm, tactile personal calendar/tasks/notes app.

## Stack
- **Backend**: FastAPI + Motor/MongoDB, used only for authentication (signup/login/JWT). Runs on port 8001.
- **Frontend**: React 19 (Create React App via craco), served on port 5000. All application data — events, tasks, notes, tags — lives in the browser's `localStorage`, namespaced per user (`calendry.v1.<uid>.<kind>`), via `useCollection` in `frontend/src/lib/store.js`. It is not stored in MongoDB.
- The CRA dev server proxies `/api` to the FastAPI backend (see `frontend/craco.config.js`), so the frontend always calls relative `/api/...` and everything is same-origin (no CORS setup needed). `REACT_APP_BACKEND_URL` is intentionally empty.

## Running locally
`dev.sh` starts everything in one workflow: launches `mongod` (data dir `.data/mongodb`), waits for Mongo to accept connections, starts the FastAPI backend (uvicorn, port 8001), then starts the CRA frontend (port 5000) in the foreground. The "Start application" workflow runs this script.

## Key architecture notes
- **Tags are a live, normalized collection**, not snapshots. Events/tasks/notes store only a `tagId`; label and color are resolved at render time via `useTagsCtx()` (`frontend/src/lib/tags.jsx`). Editing a tag on the "My Tags" page instantly updates every item that references it. Older `tag`/`color`/`tagColor` fields are read as a fallback for backward compatibility but are no longer written.
- **Detail popover pattern**: clicking an event/task/note anywhere in the app (calendar grid, both sidebars, every homepage widget, Tasks/Notes pages) opens `ItemDetailPopover` (a quick-view card with Edit/Delete) rather than jumping straight into the edit modal.
- **Drag-to-reschedule**: the hourly grid in Day/Week views supports native mouse-drag rescheduling of events and timed tasks; Month view and all-day rows use HTML5 drag-and-drop to move items between days.
- **Homepage widgets** (Today/Tasks/Upcoming/Notes/This week) are user-reorderable and can be shown/hidden via an "edit mode" toggle; layout is persisted to its own localStorage key, separate from general settings.

## User preferences
None recorded yet.
