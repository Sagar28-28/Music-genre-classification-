"""Inference wrapper for the trained TensorFlow/Keras 4-block 2D CNN."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any, Optional

logger = logging.getLogger(__name__)

DEFAULT_CLASSES = [
    "blues",
    "classical",
    "country",
    "disco",
    "hiphop",
    "jazz",
    "metal",
    "pop",
    "reggae",
    "rock",
]

DISPLAY_LABELS = {
    "blues": "Blues",
    "classical": "Classical",
    "country": "Country",
    "disco": "Disco",
    "hiphop": "Hip-Hop",
    "hip-hop": "Hip-Hop",
    "jazz": "Jazz",
    "metal": "Metal",
    "pop": "Pop",
    "reggae": "Reggae",
    "rock": "Rock",
}


def format_genre_label(raw_label: str) -> str:
    normalized = raw_label.strip().lower()
    return DISPLAY_LABELS.get(normalized, raw_label.strip().title())


class GenreCNNClassifier:
    """Loads the Keras model once and serves deterministic multi-segment genre inference."""

    def __init__(
        self,
        model_path: str | Path,
        labels_path: Optional[str | Path] = None,
        norm_path: Optional[str | Path] = None,
    ) -> None:
        self.model_path = Path(model_path)
        self.labels_path = Path(labels_path) if labels_path else None
        self.norm_path = Path(norm_path) if norm_path else None

        self.model: Any = None
        self.class_labels: list[str] = list(DEFAULT_CLASSES)
        self.norm_mean: Optional[float] = None
        self.norm_std: Optional[float] = None
        self.input_shape: Optional[tuple[Any, ...]] = None
        self.output_shape: Optional[tuple[Any, ...]] = None
        self.load_error: Optional[str] = None

    @property
    def is_loaded(self) -> bool:
        return self.model is not None

    def _resolve_model_file(self) -> Optional[Path]:
        if self.model_path.is_file():
            return self.model_path
        models_dir = self.model_path.parent
        if models_dir.is_dir():
            for ext in ("*.keras", "*.h5"):
                matches = sorted(models_dir.glob(ext))
                if matches:
                    return matches[0]
        return None

    def load(self) -> bool:
        """Attempt to load the trained Keras model, verify shapes, and read metadata."""
        resolved = self._resolve_model_file()
        if resolved is None:
            self.load_error = (
                f"Model file not found at {self.model_path}. "
                "Place the trained music_genre_cnn.keras file in models/."
            )
            logger.warning(self.load_error)
            return False

        self.model_path = resolved

        if self.labels_path and self.labels_path.is_file():
            try:
                loaded_labels = json.loads(self.labels_path.read_text(encoding="utf-8"))
                if isinstance(loaded_labels, list) and len(loaded_labels) == 10:
                    self.class_labels = [str(label).strip().lower() for label in loaded_labels]
            except Exception as exc:
                logger.warning("Could not read class labels from %s: %s", self.labels_path, exc)

        if self.norm_path and self.norm_path.is_file():
            try:
                params = json.loads(self.norm_path.read_text(encoding="utf-8"))
                if isinstance(params, dict):
                    self.norm_mean = float(params["mean"]) if "mean" in params else None
                    self.norm_std = float(params["std"]) if "std" in params else None
            except Exception as exc:
                logger.warning("Could not read normalization stats from %s: %s", self.norm_path, exc)

        try:
            import tensorflow as tf  # type: ignore

            model = tf.keras.models.load_model(str(self.model_path))
            in_shape = tuple(model.input_shape) if hasattr(model, "input_shape") else None
            out_shape = tuple(model.output_shape) if hasattr(model, "output_shape") else None

            if out_shape and len(out_shape) >= 2 and out_shape[-1] != len(self.class_labels):
                self.load_error = (
                    f"Model output class count ({out_shape[-1]}) does not match "
                    f"expected class label count ({len(self.class_labels)})."
                )
                logger.error(self.load_error)
                return False

            if in_shape and len(in_shape) == 4:
                _, h, w, c = in_shape
                if (h is not None and h != 128) or (w is not None and w != 130) or (c is not None and c != 1):
                    self.load_error = (
                        f"Model input shape {in_shape} does not match expected "
                        "Mel-spectrogram shape (None, 128, 130, 1)."
                    )
                    logger.error(self.load_error)
                    return False

            self.model = model
            self.input_shape = in_shape
            self.output_shape = out_shape
            self.load_error = None
            logger.info("Loaded SONIC AI CNN model from %s (in=%s, out=%s)", self.model_path, in_shape, out_shape)
            return True
        except Exception as exc:
            self.model = None
            self.load_error = f"Failed to load Keras model: {exc}"
            logger.exception(self.load_error)
            return False

    def predict(self, audio_path: str | Path) -> dict[str, Any]:
        """Run inference across extracted 3-second segments and average class probabilities."""
        if not self.is_loaded:
            raise RuntimeError("Machine learning model not connected. Please configure the model backend.")

        import numpy as np

        from ml.preprocessing import DEFAULT_AUDIO_CONFIG, extract_segments

        batch, duration_seconds = extract_segments(
            audio_path,
            config=DEFAULT_AUDIO_CONFIG,
            norm_mean=self.norm_mean,
            norm_std=self.norm_std,
        )
        raw_preds = np.asarray(self.model.predict(batch, verbose=0), dtype=np.float64)
        mean_probs = raw_preds.mean(axis=0)

        prob_sum = float(mean_probs.sum())
        if prob_sum > 0:
            mean_probs = mean_probs / prob_sum

        best_index = int(np.argmax(mean_probs))
        best_id = self.class_labels[best_index].lower()
        probabilities = {
            self.class_labels[i]: round(float(mean_probs[i]), 6)
            for i in range(len(self.class_labels))
        }

        return {
            "predicted_genre": format_genre_label(best_id),
            "predicted_genre_id": best_id,
            "confidence": round(float(mean_probs[best_index]), 6),
            "probabilities": probabilities,
            "audio_duration_seconds": round(duration_seconds, 2),
            "segments_analyzed": int(batch.shape[0]),
        }
