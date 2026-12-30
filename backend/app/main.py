from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

# The Docker image keeps the same folder layout as the repo.
STATIC_DIR = Path(__file__).parents[2] / "frontend" / "out"

app = FastAPI(title="Kanban Studio")


@app.get("/api/health")
def health():
    return {"status": "ok"}


# Mounted last so that API routes take precedence.
app.mount("/", StaticFiles(directory=STATIC_DIR, html=True))
