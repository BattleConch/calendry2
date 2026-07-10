#!/usr/bin/env bash
# Runs after a task merge: installs backend (pip) and frontend (yarn)
# dependencies so the app can start cleanly. No DB migrations are needed —
# MongoDB collections here are schemaless and created on first write.
set -e

cd "$(dirname "$0")/.."

pip install -r backend/requirements.txt

cd frontend && yarn install --frozen-lockfile
