from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import json
import uuid
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, Any

import asyncpg
import bcrypt
import jwt
import requests as http_requests
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from starlette.staticfiles import StaticFiles
from starlette.responses import FileResponse
from pydantic import BaseModel, EmailStr, Field, ConfigDict

import google_calendar as gcal


# ---- Config ----
JWT_ALGORITHM = "HS256"
ACCESS_TTL_MIN = 60 * 24 * 7  # 7 days for calmer UX
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:3000")

DATABASE_URL = os.environ["DATABASE_URL"]
pool: asyncpg.Pool | None = None


def new_id() -> str:
    return uuid.uuid4().hex

# The Google Calendar connector is authorized once per Repl (one Google
# account), not per app user. Scoping calendar sync to a single designated
# app user avoids one user's browser reading/writing another user's events
# through what would otherwise be a shared, unscoped calendar connection.
GOOGLE_CALENDAR_OWNER_EMAIL = os.environ.get(
    "GOOGLE_CALENDAR_OWNER_EMAIL", os.environ.get("ADMIN_EMAIL", "admin@calendry.app")
).lower()

app = FastAPI(title="Calendry API")
api = APIRouter(prefix="/api")


# ---- Password helpers ----
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


# ---- JWT helpers ----
def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TTL_MIN),
        "type": "access",
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def set_auth_cookie(response: Response, token: str):
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=ACCESS_TTL_MIN * 60,
        path="/",
    )


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        try:
            user_uuid = uuid.UUID(payload["sub"])
        except (ValueError, TypeError):
            raise HTTPException(status_code=401, detail="Invalid token")
        row = await pool.fetchrow(
            "SELECT id, email, name FROM users WHERE id = $1", user_uuid
        )
        if not row:
            raise HTTPException(status_code=401, detail="User not found")
        return {
            "id": str(row["id"]),
            "email": row["email"],
            "name": row["name"] or row["email"].split("@")[0],
        }
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ---- Models ----
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    name: Optional[str] = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class SyncEventIn(BaseModel):
    id: str
    title: str = "Untitled"
    start: str
    end: str
    description: Optional[str] = ""
    googleEventId: Optional[str] = None


class SyncIn(BaseModel):
    events: list[SyncEventIn] = []


# ---- Generic per-user item collections (events/tasks/notes/tags) ----
# Item shapes vary (recurrence rules, tagId refs, deletedOccurrences,
# exceptions, etc.) and evolve on the frontend, so we store them permissively
# rather than pinning every field here. Each item keeps its own client-issued
# "id" (a UUID string) as the stable identifier the frontend already uses;
# Mongo's _id is internal only.
ITEM_KINDS = ("events", "tasks", "notes", "tags", "settings")


class ItemIn(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: Optional[str] = None


class BulkItemsIn(BaseModel):
    model_config = ConfigDict(extra="allow")
    items: list[dict[str, Any]] = []


class ImportIn(BaseModel):
    events: list[dict[str, Any]] = []
    tasks: list[dict[str, Any]] = []
    notes: list[dict[str, Any]] = []
    tags: list[dict[str, Any]] = []
    settings: list[dict[str, Any]] = []


def _kind_or_404(kind: str) -> str:
    if kind not in ITEM_KINDS:
        raise HTTPException(status_code=404, detail="Unknown collection")
    return kind


@api.get("/{kind}")
async def list_items(kind: str, user: dict = Depends(get_current_user)):
    _kind_or_404(kind)
    rows = await pool.fetch(
        "SELECT data FROM items WHERE user_id = $1 AND kind = $2",
        uuid.UUID(user["id"]),
        kind,
    )
    return [json.loads(r["data"]) for r in rows]


@api.post("/{kind}")
async def create_item(kind: str, payload: ItemIn, user: dict = Depends(get_current_user)):
    _kind_or_404(kind)
    doc = payload.model_dump(exclude_none=False)
    if not doc.get("id"):
        doc["id"] = new_id()
    doc.setdefault("createdAt", datetime.now(timezone.utc).isoformat())
    doc["updatedAt"] = datetime.now(timezone.utc).isoformat()
    row = await pool.fetchrow(
        """
        INSERT INTO items (user_id, kind, id, data)
        VALUES ($1, $2, $3, $4::jsonb)
        ON CONFLICT (user_id, kind, id)
        DO UPDATE SET data = EXCLUDED.data, updated_at = now()
        RETURNING data
        """,
        uuid.UUID(user["id"]),
        kind,
        doc["id"],
        json.dumps(doc),
    )
    return json.loads(row["data"])


@api.put("/{kind}/{item_id}")
async def update_item(kind: str, item_id: str, payload: dict[str, Any], user: dict = Depends(get_current_user)):
    _kind_or_404(kind)
    payload = dict(payload)
    payload.pop("id", None)
    payload.pop("userId", None)
    payload["updatedAt"] = datetime.now(timezone.utc).isoformat()
    row = await pool.fetchrow(
        """
        UPDATE items SET data = data || $1::jsonb, updated_at = now()
        WHERE user_id = $2 AND kind = $3 AND id = $4
        RETURNING data
        """,
        json.dumps(payload),
        uuid.UUID(user["id"]),
        kind,
        item_id,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return json.loads(row["data"])


@api.delete("/{kind}/{item_id}")
async def delete_item(kind: str, item_id: str, user: dict = Depends(get_current_user)):
    _kind_or_404(kind)
    await pool.execute(
        "DELETE FROM items WHERE user_id = $1 AND kind = $2 AND id = $3",
        uuid.UUID(user["id"]),
        kind,
        item_id,
    )
    return {"ok": True}


@api.put("/{kind}")
async def replace_collection(kind: str, payload: BulkItemsIn, user: dict = Depends(get_current_user)):
    # Wholesale replace of a user's collection — used for tag seeding and
    # similar bulk writes where the client already computed the full list.
    _kind_or_404(kind)
    now = datetime.now(timezone.utc).isoformat()
    docs = []
    for item in payload.items:
        doc = dict(item)
        if not doc.get("id"):
            doc["id"] = new_id()
        doc.setdefault("createdAt", now)
        doc["updatedAt"] = now
        docs.append(doc)
    user_uuid = uuid.UUID(user["id"])
    async with pool.acquire() as conn:
        async with conn.transaction():
            await conn.execute(
                "DELETE FROM items WHERE user_id = $1 AND kind = $2", user_uuid, kind
            )
            if docs:
                await conn.executemany(
                    "INSERT INTO items (user_id, kind, id, data) VALUES ($1, $2, $3, $4::jsonb)",
                    [(user_uuid, kind, d["id"], json.dumps(d)) for d in docs],
                )
    return docs


@api.get("/sync/status")
async def sync_status(user: dict = Depends(get_current_user)):
    user_uuid = uuid.UUID(user["id"])
    rows = await pool.fetch(
        "SELECT kind, count(*) AS n FROM items WHERE user_id = $1 GROUP BY kind",
        user_uuid,
    )
    counts = {kind: 0 for kind in ITEM_KINDS}
    for r in rows:
        counts[r["kind"]] = r["n"]
    return counts


@api.post("/sync/import")
async def sync_import(payload: ImportIn, user: dict = Depends(get_current_user)):
    # One-time migration of a user's pre-existing localStorage data into the
    # database. Only imports into collections that are currently empty for
    # this user, so it can't be used to clobber real server data (e.g. if
    # called again accidentally, or from a stale browser tab).
    now = datetime.now(timezone.utc).isoformat()
    user_uuid = uuid.UUID(user["id"])
    imported = {}
    for kind in ITEM_KINDS:
        items = getattr(payload, kind)
        existing = await pool.fetchval(
            "SELECT count(*) FROM items WHERE user_id = $1 AND kind = $2", user_uuid, kind
        )
        if existing > 0 or not items:
            imported[kind] = 0
            continue
        docs = []
        for item in items:
            doc = dict(item)
            if not doc.get("id"):
                doc["id"] = new_id()
            doc.setdefault("createdAt", now)
            doc["updatedAt"] = now
            docs.append(doc)
        if docs:
            await pool.executemany(
                "INSERT INTO items (user_id, kind, id, data) VALUES ($1, $2, $3, $4::jsonb)",
                [(user_uuid, kind, d["id"], json.dumps(d)) for d in docs],
            )
        imported[kind] = len(docs)
    return imported


# ---- Routes ----
@api.get("/")
async def root():
    return {"message": "Calendry API", "status": "ok"}


@api.post("/auth/register")
async def register(payload: RegisterIn, response: Response):
    email = payload.email.lower().strip()
    existing = await pool.fetchrow("SELECT id FROM users WHERE email = $1", email)
    if existing is not None:
        raise HTTPException(status_code=400, detail="Email already registered")
    name = (payload.name or email.split("@")[0]).strip()
    row = await pool.fetchrow(
        """
        INSERT INTO users (email, password_hash, name)
        VALUES ($1, $2, $3)
        RETURNING id
        """,
        email,
        hash_password(payload.password),
        name,
    )
    user_id = str(row["id"])
    token = create_access_token(user_id, email)
    set_auth_cookie(response, token)
    return {"id": user_id, "email": email, "name": name, "token": token}


@api.post("/auth/login")
async def login(payload: LoginIn, response: Response):
    email = payload.email.lower().strip()
    user = await pool.fetchrow(
        "SELECT id, email, name, password_hash FROM users WHERE email = $1", email
    )
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    user_id = str(user["id"])
    token = create_access_token(user_id, email)
    set_auth_cookie(response, token)
    return {
        "id": user_id,
        "email": email,
        "name": user["name"] or email.split("@")[0],
        "token": token,
    }


@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


class GoogleAuthIn(BaseModel):
    access_token: str


@api.post("/auth/google")
async def google_auth(payload: GoogleAuthIn, response: Response):
    """Sign-in / sign-up via Google OAuth access token (obtained on the client
    via expo-auth-session).  We verify the token by hitting Google's userinfo
    endpoint — no client secret needed for this flow.  On success we return the
    same {id, email, name, token} shape as /auth/login so the mobile client can
    treat both paths identically."""
    r = http_requests.get(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        headers={"Authorization": f"Bearer {payload.access_token}"},
        timeout=10,
    )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid Google token")
    info = r.json()
    google_sub = info.get("sub", "").strip()
    email = info.get("email", "").lower().strip()
    name = (info.get("name") or email.split("@")[0]).strip()
    if not email or not google_sub:
        raise HTTPException(status_code=400, detail="Google account is missing an email address")

    # 1) Find by stable google_sub (fastest path for returning users)
    user = await pool.fetchrow(
        "SELECT id, email, name FROM users WHERE google_sub = $1", google_sub
    )
    if user is None:
        # 2) Find by email — could be an existing email/password account; link it
        user = await pool.fetchrow(
            "SELECT id, email, name FROM users WHERE email = $1", email
        )
        if user is not None:
            await pool.execute(
                "UPDATE users SET google_sub = $1 WHERE id = $2",
                google_sub,
                user["id"],
            )
        else:
            # 3) New user — create without a password (Google-only account)
            user = await pool.fetchrow(
                """
                INSERT INTO users (email, google_sub, name)
                VALUES ($1, $2, $3)
                RETURNING id, email, name
                """,
                email,
                google_sub,
                name,
            )

    user_id = str(user["id"])
    user_email = user["email"]
    user_name = user["name"] or user_email.split("@")[0]
    token = create_access_token(user_id, user_email)
    set_auth_cookie(response, token)
    return {"id": user_id, "email": user_email, "name": user_name, "token": token}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


# ---- Google Calendar two-way sync ----
# Events themselves stay in the frontend's per-user localStorage (see
# frontend/src/lib/store.js); this endpoint is a stateless bridge: the client
# sends its current events, we push the ones Google hasn't seen yet (no
# googleEventId) and pull back anything on the user's Google Calendar that
# isn't already known locally (matched by googleEventId), for the frontend to
# merge into its own store.
def _require_calendar_owner(user: dict):
    if user["email"].lower() != GOOGLE_CALENDAR_OWNER_EMAIL:
        raise HTTPException(
            status_code=403,
            detail="Google Calendar is connected to this Repl's single Google account, "
            "not per-user — only the designated calendar owner account can sync.",
        )


@api.get("/integrations/google-calendar/status")
async def google_calendar_status(user: dict = Depends(get_current_user)):
    if user["email"].lower() != GOOGLE_CALENDAR_OWNER_EMAIL:
        return {"connected": False, "owner": False}
    return {"connected": gcal.is_connected(), "owner": True}


@api.post("/integrations/google-calendar/sync")
async def google_calendar_sync(payload: SyncIn, user: dict = Depends(get_current_user)):
    _require_calendar_owner(user)
    if not gcal.is_connected():
        raise HTTPException(status_code=409, detail="Google Calendar is not connected")

    pushed = []
    failed = []
    for ev in payload.events:
        if ev.googleEventId:
            continue
        try:
            created = gcal.create_event(ev.title, ev.start, ev.end, ev.description or "")
            pushed.append({"localId": ev.id, "googleEventId": created["id"]})
        except Exception:
            logger.exception("Failed to push event %s to Google Calendar", ev.id)
            failed.append({"localId": ev.id, "reason": "push_failed"})

    known_google_ids = {ev.googleEventId for ev in payload.events if ev.googleEventId}
    known_google_ids.update(p["googleEventId"] for p in pushed)

    now = datetime.now(timezone.utc)
    time_min = (now - timedelta(days=30)).isoformat()
    time_max = (now + timedelta(days=180)).isoformat()
    try:
        remote_events = gcal.list_events(time_min, time_max)
    except Exception as e:
        logger.exception("Failed to pull events from Google Calendar")
        raise HTTPException(status_code=502, detail="Could not reach Google Calendar to pull events") from e

    pulled = []
    for remote in remote_events:
        if remote.get("id") in known_google_ids:
            continue
        start = remote.get("start", {}).get("dateTime") or remote.get("start", {}).get("date")
        end = remote.get("end", {}).get("dateTime") or remote.get("end", {}).get("date")
        if not start or not end:
            continue
        pulled.append({
            "title": remote.get("summary") or "Untitled",
            "start": start,
            "end": end,
            "description": remote.get("description") or "",
            "googleEventId": remote.get("id"),
        })

    return {"pushed": pushed, "pulled": pulled, "failed": failed}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("calendry")


@app.on_event("startup")
async def on_startup():
    global pool
    pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=10)

    # Schema migrations (idempotent)
    # google_sub: stable Google user ID for Sign-in-with-Google; unique so two
    # accounts can't claim the same Google identity.
    await pool.execute(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT UNIQUE"
    )
    # password_hash becomes nullable now that Google-only accounts exist.
    await pool.execute(
        "ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL"
    )

    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@calendry.app").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await pool.fetchrow(
        "SELECT password_hash FROM users WHERE email = $1", admin_email
    )
    if existing is None:
        await pool.execute(
            "INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3)",
            admin_email,
            hash_password(admin_password),
            "Admin",
        )
        logger.info("Seeded admin user %s", admin_email)
    elif existing["password_hash"] and not verify_password(admin_password, existing["password_hash"]):
        await pool.execute(
            "UPDATE users SET password_hash = $1 WHERE email = $2",
            hash_password(admin_password),
            admin_email,
        )


@app.on_event("shutdown")
async def on_shutdown():
    if pool is not None:
        await pool.close()


# ---- Serve the production frontend build (if present) ----
# In development the CRA dev server (yarn start) serves the frontend on its
# own port and proxies /api to this backend. In production there is a single
# process: this backend also serves the built frontend so the whole app runs
# on one port for the deployment's startup probe and routing.
FRONTEND_BUILD_DIR = ROOT_DIR.parent / "frontend" / "build"
if FRONTEND_BUILD_DIR.is_dir():
    app.mount(
        "/static", StaticFiles(directory=FRONTEND_BUILD_DIR / "static"), name="static"
    )

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        candidate = FRONTEND_BUILD_DIR / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_BUILD_DIR / "index.html")
