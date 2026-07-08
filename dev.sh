#!/usr/bin/env bash
# Runs MongoDB, the FastAPI backend, and the CRA frontend together.
set -e

mkdir -p .data/mongodb
if ! pgrep -f "mongod --dbpath" > /dev/null; then
  mongod --dbpath .data/mongodb --port 27017 --bind_ip 127.0.0.1 --logpath .data/mongodb.log &
fi

# Wait for mongod to accept connections
for i in $(seq 1 30); do
  if (echo > /dev/tcp/127.0.0.1/27017) >/dev/null 2>&1; then break; fi
  sleep 0.5
done

(cd backend && uvicorn server:app --host 0.0.0.0 --port 8001 --reload) &

cd frontend && PORT=5000 HOST=0.0.0.0 exec yarn start
