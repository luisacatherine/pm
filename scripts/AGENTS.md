# Scripts

Start and stop the app in Docker. The image and container are both named `pm`.

- Mac and Linux: `scripts/start.sh` and `scripts/stop.sh`
- Windows: `scripts/start.ps1` and `scripts/stop.ps1`

Start rebuilds the image and replaces any running container, then waits until the app responds. It needs a `.env` file in the project root, which is passed to the container at run time and is never copied into the image. The database is kept in the `pm-data` Docker volume, which stopping and rebuilding leave in place. The app is only reachable from this machine, at http://localhost:8000.
