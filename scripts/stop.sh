#!/bin/sh
# Stop the app on Mac or Linux.
set -e

docker rm -f pm >/dev/null
echo "Stopped"
