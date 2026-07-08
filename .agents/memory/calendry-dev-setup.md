---
name: Calendry dev environment setup
description: How the imported Calendry (FastAPI + CRA) project is wired to run in Replit's dev environment, and where app data actually lives.
---

- The backend (FastAPI/Motor/Mongo) is used only for auth. All app data (events, tasks, notes, tags) lives in the browser's localStorage per user, not in MongoDB — don't assume a Mongo query will show app content.
- The CRA dev server proxies `/api` to the backend (`frontend/craco.config.js`), and the frontend calls relative `/api/...` URLs (`REACT_APP_BACKEND_URL=""`). This keeps everything same-origin through the CRA dev server, avoiding CORS setup entirely.
  **Why:** the project runs both frontend and backend on different internal ports but must be reachable through a single Replit-proxied port; proxying through webpack devServer was simpler than configuring CORS headers.
- Startup is unified in `dev.sh`: starts `mongod`, waits for port 27017, starts uvicorn on 8001, then runs the CRA dev server in the foreground on port 5000. The workflow just runs `bash dev.sh`.
