"""Thin client for the Replit-managed Google Calendar connector.

Talks to Google's Calendar API directly using an access token fetched from
Replit's connectors service (no client secret / OAuth flow to manage
ourselves — Replit handles refresh). See the `integrations` skill for the
general pattern; this module is the Python equivalent of the JS snippet.
"""
import os
import requests

CALENDAR_API = "https://www.googleapis.com/calendar/v3"


def _x_replit_token() -> str:
    if os.environ.get("REPL_IDENTITY"):
        return "repl " + os.environ["REPL_IDENTITY"]
    if os.environ.get("WEB_REPL_RENEWAL"):
        return "depl " + os.environ["WEB_REPL_RENEWAL"]
    raise RuntimeError("No REPL_IDENTITY or WEB_REPL_RENEWAL available to authenticate with connectors")


def get_access_token() -> str:
    hostname = os.environ.get("REPLIT_CONNECTORS_HOSTNAME")
    if not hostname:
        raise RuntimeError("REPLIT_CONNECTORS_HOSTNAME is not set")
    resp = requests.get(
        f"https://{hostname}/api/v2/connection",
        params={"include_secrets": "true", "connector_names": "google-calendar"},
        headers={"Accept": "application/json", "X_REPLIT_TOKEN": _x_replit_token()},
        timeout=15,
    )
    resp.raise_for_status()
    items = resp.json().get("items") or []
    if not items:
        raise RuntimeError("Google Calendar is not connected")
    settings = items[0].get("settings") or {}
    token = (
        settings.get("access_token")
        or (settings.get("oauth") or {}).get("credentials", {}).get("access_token")
    )
    if not token:
        raise RuntimeError("Google Calendar connection has no access token")
    return token


def _headers():
    return {"Authorization": f"Bearer {get_access_token()}", "Content-Type": "application/json"}


def is_connected() -> bool:
    try:
        get_access_token()
        return True
    except Exception:
        return False


def list_events(time_min_iso: str, time_max_iso: str):
    events, page_token = [], None
    while True:
        params = {
            "timeMin": time_min_iso,
            "timeMax": time_max_iso,
            "singleEvents": "true",
            "maxResults": 250,
        }
        if page_token:
            params["pageToken"] = page_token
        resp = requests.get(
            f"{CALENDAR_API}/calendars/primary/events", params=params, headers=_headers(), timeout=20
        )
        resp.raise_for_status()
        data = resp.json()
        events.extend(data.get("items", []))
        page_token = data.get("nextPageToken")
        if not page_token:
            break
    return events


def create_event(title: str, start_iso: str, end_iso: str, description: str = ""):
    body = {
        "summary": title or "Untitled",
        "description": description or "",
        "start": {"dateTime": start_iso},
        "end": {"dateTime": end_iso},
    }
    resp = requests.post(f"{CALENDAR_API}/calendars/primary/events", json=body, headers=_headers(), timeout=20)
    resp.raise_for_status()
    return resp.json()


def update_event(google_event_id: str, title: str, start_iso: str, end_iso: str, description: str = ""):
    body = {
        "summary": title or "Untitled",
        "description": description or "",
        "start": {"dateTime": start_iso},
        "end": {"dateTime": end_iso},
    }
    resp = requests.patch(
        f"{CALENDAR_API}/calendars/primary/events/{google_event_id}", json=body, headers=_headers(), timeout=20
    )
    resp.raise_for_status()
    return resp.json()
