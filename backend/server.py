from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional

import bcrypt
import jwt
from bson import ObjectId
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field

import google_calendar as gcal


# ---- Config ----
JWT_ALGORITHM = "HS256"
ACCESS_TTL_MIN = 60 * 24 * 7  # 7 days for calmer UX
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:3000")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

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
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return {
            "id": str(user["_id"]),
            "email": user["email"],
            "name": user.get("name", user["email"].split("@")[0]),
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


# ---- Routes ----
@api.get("/")
async def root():
    return {"message": "Calendry API", "status": "ok"}


@api.post("/auth/register")
async def register(payload: RegisterIn, response: Response):
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing is not None:
        raise HTTPException(status_code=400, detail="Email already registered")
    doc = {
        "email": email,
        "password_hash": hash_password(payload.password),
        "name": (payload.name or email.split("@")[0]).strip(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    result = await db.users.insert_one(doc)
    user_id = str(result.inserted_id)
    token = create_access_token(user_id, email)
    set_auth_cookie(response, token)
    return {"id": user_id, "email": email, "name": doc["name"], "token": token}


@api.post("/auth/login")
async def login(payload: LoginIn, response: Response):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    user_id = str(user["_id"])
    token = create_access_token(user_id, email)
    set_auth_cookie(response, token)
    return {
        "id": user_id,
        "email": email,
        "name": user.get("name", email.split("@")[0]),
        "token": token,
    }


@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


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
    await db.users.create_index("email", unique=True)
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@calendry.app").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded admin user %s", admin_email)
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one(
            {"email": admin_email},
            {"$set": {"password_hash": hash_password(admin_password)}},
        )


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
