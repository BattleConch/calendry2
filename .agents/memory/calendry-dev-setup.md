---
name: Calendry dev setup
description: How Calendry's dev environment is wired (proxying, storage, DB) and Replit-environment package-install quirks hit while working on it.
---

Same-origin proxy dev setup avoids CORS; events/tasks/notes/tags persist via `/api/{kind}` CRUD, localStorage is just a cache.

## Database: Replit-managed PostgreSQL (migrated from local MongoDB)

The backend previously ran its own local `mongod` process (dev.sh) with Motor/PyMongo. It was migrated to Replit's managed Postgres via `asyncpg`, because local MongoDB has no persistent storage and doesn't work on a stateless Autoscale/Cloud Run deployment target.

**Schema preserves the pre-existing schema-less design**: a single `items` table (`user_id UUID, kind TEXT, id TEXT, data JSONB, created_at, updated_at`, PK `(user_id, kind, id)`) holds all of events/tasks/notes/tags/settings — mirrors the old per-kind Mongo collections without forcing a rigid relational schema per item type. `users` is a normal table. Item `id` values are `uuid.uuid4().hex` strings (previously Mongo ObjectId strings) — opaque to the frontend either way.

**Why:** keeps the flexible-schema architecture (see tag-architecture memory) while getting a stateless-deployment-compatible, persistent database, with the smallest possible code diff.

**How to apply:** any new backend endpoint touching per-user data should go through the generic `items` table via `kind`, not create a new dedicated table, unless the data genuinely needs relational structure Postgres-side.

## Production deployment: single-process, serves frontend from backend

Deployment target is `autoscale`. Build command runs `cd frontend && yarn build`; run command starts only the FastAPI backend (`uvicorn server:app --host 0.0.0.0 --port 5000`), which also mounts the CRA `build/` directory and serves `index.html` for unmatched routes (SPA fallback) — so there's one process and one port in production, unlike dev (separate CRA dev server + backend, proxied).

**Why:** Autoscale/Cloud Run only runs one `run` command and health-checks `GET /`; running two separate dev-style servers isn't viable in production.

## Environment defect (root-caused and fixed): `.pythonlibs/bin/python3.12` was a raw symlink into `/nix/store`, breaking `uv` for every package, locally and in deployment builds

**Symptom:** `uv add <pkg>`, `installLanguagePackages`, and the deployment build's own "Installing packages" step (which runs `uv lock` + `uv sync` against `pyproject.toml`/`uv.lock`) all failed identically with `Permission denied` trying to create a dir under `/nix/store/.../site-packages` — even with `UV_PROJECT_ENVIRONMENT=/home/runner/workspace/.pythonlibs` set correctly, and even for a trivial unrelated package (confirmed it wasn't package-specific). Since the deployment build runs the *exact same broken `uv sync`*, any package declared only via the old `--target` workaround (present on disk in `.pythonlibs` but absent from `pyproject.toml`) never reaches the deployed container — production's Python env is rebuilt fresh from `pyproject.toml`/`uv.lock` at build time, not copied from the dev `.pythonlibs` contents. That produced a deploy that built and pushed successfully but crashed instantly on startup (`ModuleNotFoundError`) with zero captured runtime logs (crash-loop too fast to log).

**Root cause:** `.pythonlibs/bin/python3.12` (and `python`/`python3`) were symlinks straight to the nix store's wrapped python binary, and `.pythonlibs/pyvenv.cfg` was missing. Without a real venv marker, `uv`/Python couldn't recognize `.pythonlibs` as a venv and fell back to treating the nix store's (read-only, `dr-xr-xr-x`) site-packages as the install target.

**Fix:** replace the symlinks with a real copy of the interpreter binary, and add a proper `pyvenv.cfg`:
```bash
cp /nix/store/<...>-python-wrapped-*/bin/.python-wrapped .pythonlibs/bin/python3.12
chmod +x .pythonlibs/bin/python3.12
ln -sf python3.12 .pythonlibs/bin/python3
ln -sf python3.12 .pythonlibs/bin/python
cat > .pythonlibs/pyvenv.cfg << 'EOF'
home = /home/runner/workspace/.pythonlibs/bin
include-system-site-packages = false
version = 3.12.12
EOF
```
After this, `sys.prefix` correctly resolves to `.pythonlibs` and `uv sync` installs there instead of erroring.

**Caveat — `uv sync` prunes anything not declared:** once `.pythonlibs` is a real venv, `uv sync` treats `pyproject.toml`/`uv.lock` as the full source of truth and **uninstalls every package not listed there** (it removed fastapi/uvicorn/etc. that had been installed by other means over time). Before running `uv sync` for the first time after this fix, list every package actually in use (check `backend/requirements.txt` or equivalent) and add all of them to `pyproject.toml`'s `dependencies` first, then `uv lock && uv sync`, so nothing already in use gets silently removed.

**Side effect to watch for:** running `uv add`/`uv init` creates a stray root-level `main.py` (a `uv init` stub) — delete it, it's not part of the app. Do NOT delete `pyproject.toml`/`uv.lock` themselves; they are now the real manifest deployment installs from.
