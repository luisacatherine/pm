#!/bin/sh
# Build and start the app on Mac or Linux.
set -e
cd "$(dirname "$0")/.."

docker build -t pm .
docker rm -f pm >/dev/null 2>&1 || true
docker run -d --name pm --env-file .env -p 127.0.0.1:8000:8000 pm >/dev/null

echo "Running at http://localhost:8000"
