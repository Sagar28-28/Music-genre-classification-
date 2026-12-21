"""FastAPI application entry point for SONIC AI."""

from __future__ import annotations

import json
import logging
import tempfile
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.app.core.config import (
    ALLOWED_EXTENSIONS,
    ALLOWED_ORIGINS,
    DATABASE_PATH,
    MAX_UPLOAD_BYTES,
    MAX_UPLOAD_MB,
    METRICS_PATH,
    MODEL_LABELS_PATH,
    MODEL_NORM_PATH,
    MODEL_PATH,
)
from backend.app.database.repository import AnalysisHistoryRepository
from ml.inference import DEFAULT_CLASSES, GenreCNNClassifier, format_genre_label

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("sonic_ai")

ARCHITECTURE_LAYERS = [
    {"name": "Input Audio", "detail": "22,050 Hz mono waveform (3s segments)"},
    {"name": "Audio Preprocessing", "detail": "Resampling, peak normalization & framing"},
    {"name": "Mel-Spectrogram", "detail": "128 Mel bins × 130 frames (log-dB scaled)"},
    {"name": "Convolutional Block 1", "detail": "Conv2D(32, 3×3) + BatchNorm + ReLU + MaxPool + Dropout"},
    {"name": "Convolutional Block 2", "detail": "Conv2D(64, 3×3) + BatchNorm + ReLU + MaxPool + Dropout"},
    {"name": "Convolutional Block 3", "detail": "Conv2D(128, 3×3) + BatchNorm + ReLU + MaxPool + Dropout"},
    {"name": "Convolutional Block 4", "detail": "Conv2D(256, 3×3) + BatchNorm + ReLU + MaxPool + Dropout"},
    {"name": "Global Average Pooling", "detail": "Spatial feature map aggregation (256-dim vector)"},
    {"name": "Dense Layer", "detail": "Fully connected representation + Dropout"},
    {"name": "Softmax Output", "detail": "10-class probability distribution"},
    {"name": "Predicted Music Genre", "detail": "Argmax genre label with confidence score"},
]


def is_valid_audio_signature(data: bytes, ext: str) -> bool:
    if len(data) < 12:
        return False
    if ext == ".wav":
        return data[:4] == b"RIFF" and data[8:12] == b"WAVE"
    if ext == ".flac":
        return data[:4] == b"fLaC"
    if ext == ".ogg":
        return data[:4] == b"OggS"
    if ext == ".mp3":
        if data[:3] == b"ID3":
            return True
        return data[0] == 0xFF and (data[1] & 0xE0) == 0xE0
    return False


classifier = GenreCNNClassifier(
    model_path=MODEL_PATH,
    labels_path=MODEL_LABELS_PATH,
    norm_path=MODEL_NORM_PATH,
)
history_repo = AnalysisHistoryRepository(DATABASE_PATH)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Starting SONIC AI FastAPI backend...")
    classifier.load()
    yield
    logger.info("Shutting down SONIC AI FastAPI backend.")


app = FastAPI(
    title="SONIC AI API",
    description="Music Genre Classification API powered by GTZAN and a 4-block 2D CNN.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "SONIC AI FastAPI",
        "model_loaded": classifier.is_loaded,
        "model_connected": classifier.is_loaded,
        "model_path": str(classifier.model_path),
        "model_error": classifier.load_error,
        "database_ready": True,
        "max_upload_mb": MAX_UPLOAD_MB,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/model/info")
def model_info():
    return {
        "architecture": "4-block 2D CNN",
        "framework": "TensorFlow / Keras",
        "dataset": "GTZAN",
        "input_shape": [128, 130, 1],
        "input_description": "128 × 130 Mel-spectrogram",
        "sample_rate_hz": 22050,
        "segment_duration_seconds": 3,
        "classes": classifier.class_labels,
        "num_classes": len(classifier.class_labels),
        "unique_tracks": 986,
        "total_segments": 9860,
        "model_path": str(classifier.model_path),
        "model_file_present": classifier.model_path.is_file(),
        "model_loaded": classifier.is_loaded,
        "connected": classifier.is_loaded,
        "normalization_loaded": classifier.norm_mean is not None and classifier.norm_std is not None,
        "status_message": (
            "Trained CNN model loaded and ready for inference."
            if classifier.is_loaded
            else classifier.load_error or "Machine learning model not connected."
        ),
        "layers": ARCHITECTURE_LAYERS,
    }


@app.get("/api/model/metrics")
def model_metrics():
    if not METRICS_PATH.is_file():
        return {
            "available": False,
            "message": "Evaluation results not available",
            "detail": f"Expected verified evaluation JSON at {METRICS_PATH}.",
        }
    try:
        payload = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
        if not isinstance(payload, dict):
            raise ValueError("Evaluation JSON must be an object.")
        return {"available": True, "source": "evaluation_file", **payload}
    except Exception as exc:
        logger.exception("Failed to read model metrics file: %s", exc)
        return {
            "available": False,
            "message": "Evaluation results not available",
            "detail": "Metrics file could not be parsed.",
        }


@app.get("/api/genres")
def get_genres():
    return {
        "dataset": {
            "name": "GTZAN Music Genre Dataset",
            "genreCount": len(DEFAULT_CLASSES),
            "originalRecordings": 1000,
            "uniqueTracks": 986,
            "duplicateTracksRemoved": 14,
            "extractedSegments": 9860,
        },
        "genres": [{"id": g, "name": format_genre_label(g)} for g in classifier.class_labels],
    }


@app.post("/api/predict")
async def predict(file: UploadFile = File(...)):
    raw_name = (file.filename or "audio.wav").replace("\\", "/").split("/")[-1]
    original_name = Path(raw_name).name
    ext = Path(original_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format. Allowed formats: WAV, MP3, FLAC, OGG.",
        )

    # Chunked streaming read prevents oversized payloads from exhausting memory
    buffer = bytearray()
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        buffer.extend(chunk)
        if len(buffer) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"Audio file exceeds the {MAX_UPLOAD_MB} MB upload limit.",
            )

    contents = bytes(buffer)
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")

    if not is_valid_audio_signature(contents, ext):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid or corrupted {ext[1:].upper()} audio header.",
        )

    if not classifier.is_loaded:
        return JSONResponse(
            status_code=503,
            content={
                "success": False,
                "connected": False,
                "error": "Machine learning model not connected. Please configure the model backend.",
                "detail": classifier.load_error,
            },
        )

    safe_name = "".join(ch for ch in original_name if ch.isalnum() or ch in "._-") or f"upload{ext}"
    tmp_path: Optional[Path] = None
    started_at = time.perf_counter()

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(contents)
            tmp_path = Path(tmp.name)

        result = classifier.predict(tmp_path)
        elapsed_ms = int((time.perf_counter() - started_at) * 1000)
        record_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc).isoformat()

        record = {
            "id": record_id,
            "filename": safe_name,
            "file_size_bytes": len(contents),
            "predicted_genre": result["predicted_genre"],
            "confidence": result["confidence"],
            "probabilities": result["probabilities"],
            "audio_duration_seconds": result["audio_duration_seconds"],
            "analysis_duration_ms": elapsed_ms,
            "model_source": "cnn-fastapi",
            "created_at": created_at,
        }
        history_repo.save(record)

        return {"success": True, **record, "segments_analyzed": result["segments_analyzed"]}
    except Exception as exc:
        logger.exception("Prediction failed for %s: %s", safe_name, exc)
        raise HTTPException(status_code=422, detail=f"Audio processing failed: {exc}") from exc
    finally:
        if tmp_path and tmp_path.exists():
            tmp_path.unlink(missing_ok=True)


@app.get("/api/history")
def list_history(
    genre: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    sort: str = Query(default="desc", pattern="^(asc|desc)$"),
):
    items = history_repo.list(genre=genre, search=search, sort=sort)
    return {"total": len(items), "items": items}


@app.get("/api/history/{record_id}")
def get_history_item(record_id: str):
    item = history_repo.get(record_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Analysis record not found.")
    return item


@app.delete("/api/history/{record_id}")
def delete_history_item(record_id: str):
    deleted = history_repo.delete(record_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Analysis record not found.")
    return {"success": True, "deleted_id": record_id}


@app.delete("/api/history")
def clear_history():
    deleted_count = history_repo.clear()
    return {"success": True, "deleted_count": deleted_count}
