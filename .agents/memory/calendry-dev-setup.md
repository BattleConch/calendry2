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

**Patching the local dev `.pythonlibs` interpreter (copy the binary + write `pyvenv.cfg`) does fix `uv sync` in the interactive shell, but does NOT fix deployment** — the deployment build provisions its own fresh Python environment from the identical broken nix derivation, hitting the exact same `Permission denied` regardless of any local `.pythonlibs` patch. Confirmed by a deploy build failing on the identical error after the local-only fix.

**Actual fix that works for deployment: stop using `uv`/pip for Python runtime deps entirely; install them as Nix packages instead.** `installSystemDependencies({ packages: ["python312Packages.<name>"] })` adds packages under `pkgs.python312Packages.*` to `replit.nix`, which the Nix layer builds and exposes on `PYTHONPATH` automatically — no writable-site-packages step involved, so it works identically in dev and in the deployment build. Keep `pyproject.toml`'s `dependencies = []` (empty) so the deployment build's `uv sync` step has nothing to install and trivially no-ops instead of failing. Verify by importing with the raw nix-wrapped interpreter directly (not `.pythonlibs/bin/python`) to confirm it doesn't depend on any pip-installed package.

**Side effect to watch for:** running `uv add`/`uv init` creates a stray root-level `main.py` (a `uv init` stub) — delete it, it's not part of the app.

## Autoscale deployments must bind to `$PORT`, not a hardcoded port

**Symptom:** build succeeds (packages install, frontend builds, image pushes) but promote repeatedly fails at "Creating Autoscale service" with **zero runtime logs** — the container never becomes healthy, but nothing is ever printed, because it's not crashing, it's just listening on the wrong port so the health check (`GET /`) can never reach it.

**Why:** Autoscale/Cloud Run assigns the actual listen port via the `PORT` env var at runtime and expects the app to bind to it — a hardcoded port (e.g. `5000`) works fine locally/in dev but silently fails the health check in production if it doesn't match what Cloud Run actually probes.

**How to apply:** the deployment `run` command must read `$PORT` with a sane local fallback, e.g. `uvicorn server:app --host 0.0.0.0 --port ${PORT:-5000}` — never hardcode the port in the production run command.
