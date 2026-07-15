#!/usr/bin/env bash
# Runs the FastAPI backend (backed by Replit's Postgres) and the CRA frontend together.
set -e

(cd backend && uvicorn server:app --host 0.0.0.0 --port 8001 --reload) &

cd frontend && PORT=5000 HOST=0.0.0.0 exec yarn start
