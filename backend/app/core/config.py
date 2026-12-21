"""SONIC AI FastAPI backend configuration loaded from environment variables."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

ROOT_DIR = Path(__file__).resolve().parents[3]

MODEL_PATH = Path(os.getenv("MODEL_PATH", str(ROOT_DIR / "models" / "music_genre_cnn.keras")))
MODEL_LABELS_PATH = Path(os.getenv("MODEL_LABELS_PATH", str(ROOT_DIR / "models" / "class_labels.json")))
MODEL_NORM_PATH = Path(os.getenv("MODEL_NORM_PATH", str(ROOT_DIR / "models" / "norm_params.json")))
METRICS_PATH = Path(os.getenv("METRICS_PATH", str(ROOT_DIR / "outputs" / "metrics" / "evaluation.json")))
DATABASE_PATH = Path(os.getenv("DATABASE_PATH", str(ROOT_DIR / "data" / "sonic_ai.sqlite")))

MAX_UPLOAD_MB = max(1, min(100, int(os.getenv("MAX_UPLOAD_MB", "25"))))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024

ALLOWED_EXTENSIONS = {".wav", ".mp3", ".flac", ".ogg"}
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]
