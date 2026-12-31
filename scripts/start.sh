#!/bin/sh
# Build and start the app on Mac or Linux.
set -e
cd "$(dirname "$0")/.."

docker build -t pm .
docker rm -f pm >/dev/null 2>&1 || true
docker run -d --name pm --env-file .env -v pm-data:/data -p 127.0.0.1:8000:8000 pm >/dev/null

# Wait until the app responds.
curl -fs -o /dev/null --retry 30 --retry-delay 1 --retry-all-errors http://localhost:8000/api/health || {
    echo "The app did not respond. Run 'docker logs pm' to see why."
    exit 1
}

echo "Running at http://localhost:8000"
