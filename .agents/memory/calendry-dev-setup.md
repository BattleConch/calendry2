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

## Environment quirk: `uv add` / `installLanguagePackages` can fail with a permission error on this repl

`uv add <pkg>` and the `installLanguagePackages` callback tried to install into the read-only `/nix/store` Python instead of the project's `.pythonlibs` venv (`Permission denied` creating a dir under `/nix/store/.../site-packages`), even though `UV_PROJECT_ENVIRONMENT=/home/runner/workspace/.pythonlibs` was set correctly.

**Workaround that works:** `uv pip install --target .pythonlibs/lib/python3.12/site-packages <pkg>` (run via ShellExec from the workspace root) installs correctly into the existing `.pythonlibs` site-packages used by the running interpreter.

**Side effect to watch for:** running `uv add` at all creates a stray root-level `main.py` + `pyproject.toml` (a `uv init` stub for a project named `repl-nix-workspace`) even when the install itself fails. `main.py` is not part of the app — delete it. **Do NOT delete `pyproject.toml`/`uv.lock` even though the local `uv sync`/`uv add` install fails** — the deployment build's own package-install step reads dependencies from `pyproject.toml`/`uv.lock`, not from `.pythonlibs`'s actual on-disk contents or from `backend/requirements.txt`. If a package is only physically present in `.pythonlibs` (via the `--target` workaround) but absent from `pyproject.toml`'s `dependencies`, the deployed container won't have it and the app will crash on startup with zero runtime logs (crash-loops before health check, no stdout captured) even though local dev works fine. Fix: manually edit `dependencies = [...]` in `pyproject.toml` to include the package, then run `uv lock` (this succeeds and updates `uv.lock` even though `uv sync`/`uv add` cannot install locally) — that's enough for deployment to pick it up correctly.
