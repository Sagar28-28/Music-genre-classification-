"""Train the SONIC AI 4-block 2D CNN on the GTZAN Music Genre Dataset.

Prevents data leakage by:
  1. Removing exact duplicate audio files via SHA-256 hash before splitting.
  2. Splitting at the TRACK level (train / val / test) BEFORE slicing into
     3-second segments, so segments from the same song never appear in two splits.
  3. Computing normalization statistics (mean, std) strictly on the training split.

Produces the exact artifacts expected by `ml/inference.py`, FastAPI, and Streamlit:
  - models/music_genre_cnn.keras
  - models/class_labels.json
  - models/norm_params.json
  - outputs/metrics/evaluation.json

Usage:
  python ml/train_gtzan_cnn.py --data_dir path/to/gtzan/genres_original --epochs 40
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path
from typing import Any

import numpy as np

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ml.inference import DEFAULT_CLASSES
from ml.preprocessing import DEFAULT_AUDIO_CONFIG, compute_mel_spectrogram, load_audio_waveform

AUDIO_EXTENSIONS = {".wav", ".au", ".mp3", ".flac", ".ogg"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def collect_unique_tracks(data_dir: Path, classes: list[str]) -> tuple[list[tuple[Path, int]], int]:
    """Scan genre folders and exclude exact duplicate audio files."""
    seen_hashes: set[str] = set()
    tracks: list[tuple[Path, int]] = []
    duplicates_removed = 0

    for class_idx, genre in enumerate(classes):
        genre_dir = data_dir / genre
        if not genre_dir.is_dir():
            raise FileNotFoundError(f"Expected genre folder not found: {genre_dir}")

        for audio_path in sorted(genre_dir.iterdir()):
            if not audio_path.is_file() or audio_path.suffix.lower() not in AUDIO_EXTENSIONS:
                continue
            digest = sha256_file(audio_path)
            if digest in seen_hashes:
                duplicates_removed += 1
                continue
            seen_hashes.add(digest)
            tracks.append((audio_path, class_idx))

    return tracks, duplicates_removed


def extract_track_segments(track_list: list[tuple[Path, int]]) -> tuple[np.ndarray, np.ndarray]:
    """Extract up to 10 fixed 3-second log-Mel spectrograms (128 x 130) per track."""
    samples_per_segment = int(DEFAULT_AUDIO_CONFIG.sample_rate * DEFAULT_AUDIO_CONFIG.segment_duration)
    specs: list[np.ndarray] = []
    labels: list[int] = []

    for path, label in track_list:
        try:
            signal, _ = load_audio_waveform(path, DEFAULT_AUDIO_CONFIG)
        except Exception as exc:
            print(f"[SKIP] Could not decode {path.name}: {exc}")
            continue

        num_segments = max(1, len(signal) // samples_per_segment)
        num_segments = min(num_segments, 10)
        if len(signal) < samples_per_segment:
            seg = np.pad(signal, (0, samples_per_segment - len(signal)), mode="constant")
            specs.append(compute_mel_spectrogram(seg, DEFAULT_AUDIO_CONFIG))
            labels.append(label)
        else:
            for i in range(num_segments):
                seg = signal[i * samples_per_segment : (i + 1) * samples_per_segment]
                specs.append(compute_mel_spectrogram(seg, DEFAULT_AUDIO_CONFIG))
                labels.append(label)

    x = np.stack(specs, axis=0).astype(np.float32)
    y = np.asarray(labels, dtype=np.int32)
    return x, y


def build_cnn(input_shape: tuple[int, int, int], num_classes: int):
    import tensorflow as tf  # type: ignore

    inputs = tf.keras.Input(shape=input_shape)
    x = inputs

    for filters, drop in [(32, 0.2), (64, 0.25), (128, 0.3), (256, 0.35)]:
        x = tf.keras.layers.Conv2D(filters, (3, 3), padding="same", use_bias=False)(x)
        x = tf.keras.layers.BatchNormalization()(x)
        x = tf.keras.layers.Activation("relu")(x)
        x = tf.keras.layers.MaxPooling2D((2, 2))(x)
        x = tf.keras.layers.Dropout(drop)(x)

    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dense(128, activation="relu")(x)
    x = tf.keras.layers.Dropout(0.4)(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax")(x)

    model = tf.keras.Model(inputs=inputs, outputs=outputs, name="sonic_ai_4block_cnn")
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def main() -> None:
    parser = argparse.ArgumentParser(description="Train SONIC AI 4-block 2D CNN on GTZAN.")
    parser.add_argument("--data_dir", type=Path, required=True, help="Path to GTZAN genres_original directory")
    parser.add_argument("--epochs", type=int, default=40)
    parser.add_argument("--batch_size", type=int, default=32)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, precision_recall_fscore_support
    from sklearn.model_selection import train_test_split
    import tensorflow as tf  # type: ignore

    tf.keras.utils.set_random_seed(args.seed)

    print(f"Scanning GTZAN dataset in: {args.data_dir}")
    tracks, duplicates_removed = collect_unique_tracks(args.data_dir, DEFAULT_CLASSES)
    print(f"Found {len(tracks)} unique tracks (removed {duplicates_removed} exact duplicate files).")

    paths_labels = tracks
    y_tracks = [lbl for _, lbl in paths_labels]

    # Track-level stratified split (70% train / 15% val / 15% test)
    train_tracks, temp_tracks, _, temp_y = train_test_split(
        paths_labels, y_tracks, test_size=0.30, random_state=args.seed, stratify=y_tracks
    )
    val_tracks, test_tracks = train_test_split(
        temp_tracks, test_size=0.50, random_state=args.seed, stratify=temp_y
    )
    print(f"Split (tracks): train={len(train_tracks)}, val={len(val_tracks)}, test={len(test_tracks)}")

    print("Extracting 128 x 130 log-Mel spectrogram segments...")
    x_train, y_train = extract_track_segments(train_tracks)
    x_val, y_val = extract_track_segments(val_tracks)
    x_test, y_test = extract_track_segments(test_tracks)
    print(f"Segments: train={len(x_train)}, val={len(x_val)}, test={len(x_test)}")

    # Compute normalization strictly on the training set (no leakage)
    norm_mean = float(x_train.mean())
    norm_std = float(x_train.std())
    if norm_std < 1e-8:
        norm_std = 1.0

    x_train = ((x_train - norm_mean) / norm_std)[..., np.newaxis]
    x_val = ((x_val - norm_mean) / norm_std)[..., np.newaxis]
    x_test = ((x_test - norm_mean) / norm_std)[..., np.newaxis]

    models_dir = ROOT_DIR / "models"
    metrics_dir = ROOT_DIR / "outputs" / "metrics"
    models_dir.mkdir(parents=True, exist_ok=True)
    metrics_dir.mkdir(parents=True, exist_ok=True)

    model_path = models_dir / "music_genre_cnn.keras"
    model = build_cnn((128, 130, 1), len(DEFAULT_CLASSES))

    callbacks = [
        tf.keras.callbacks.ModelCheckpoint(str(model_path), save_best_only=True, monitor="val_accuracy"),
        tf.keras.callbacks.EarlyStopping(patience=8, restore_best_weights=True, monitor="val_loss"),
        tf.keras.callbacks.ReduceLROnPlateau(factor=0.5, patience=4, min_lr=1e-5, monitor="val_loss"),
    ]

    history = model.fit(
        x_train,
        y_train,
        validation_data=(x_val, y_val),
        epochs=args.epochs,
        batch_size=args.batch_size,
        callbacks=callbacks,
    )

    # Evaluate best checkpoint on held-out test segments
    best_model = tf.keras.models.load_model(str(model_path))
    probs = best_model.predict(x_test, verbose=0)
    preds = np.argmax(probs, axis=1)

    test_acc = float(accuracy_score(y_test, preds))
    precision, recall, f1, _ = precision_recall_fscore_support(y_test, preds, average="macro", zero_division=0)
    cm = confusion_matrix(y_test, preds).tolist()
    report_dict: dict[str, Any] = classification_report(
        y_test, preds, target_names=DEFAULT_CLASSES, output_dict=True, zero_division=0
    )

    per_genre = [
        {
            "genre": genre,
            "precision": round(float(report_dict[genre]["precision"]), 4),
            "recall": round(float(report_dict[genre]["recall"]), 4),
            "f1_score": round(float(report_dict[genre]["f1-score"]), 4),
            "support": int(report_dict[genre]["support"]),
        }
        for genre in DEFAULT_CLASSES
    ]

    (models_dir / "class_labels.json").write_text(json.dumps(DEFAULT_CLASSES, indent=2), encoding="utf-8")
    (models_dir / "norm_params.json").write_text(
        json.dumps({"mean": norm_mean, "std": norm_std}, indent=2), encoding="utf-8"
    )

    eval_payload = {
        "test_accuracy": round(test_acc, 4),
        "precision": round(float(precision), 4),
        "recall": round(float(recall), 4),
        "f1_score": round(float(f1), 4),
        "unique_tracks": len(tracks),
        "duplicates_removed": duplicates_removed,
        "history": {
            "epochs": list(range(1, len(history.history["accuracy"]) + 1)),
            "train_accuracy": [round(float(v), 4) for v in history.history["accuracy"]],
            "val_accuracy": [round(float(v), 4) for v in history.history["val_accuracy"]],
            "train_loss": [round(float(v), 4) for v in history.history["loss"]],
            "val_loss": [round(float(v), 4) for v in history.history["val_loss"]],
        },
        "confusion_matrix": {"labels": DEFAULT_CLASSES, "matrix": cm},
        "classification_report": per_genre,
    }
    (metrics_dir / "evaluation.json").write_text(json.dumps(eval_payload, indent=2), encoding="utf-8")

    print("\nTraining complete!")
    print(f"  Test Accuracy : {test_acc * 100:.2f}%")
    print(f"  Macro F1      : {f1 * 100:.2f}%")
    print(f"  Model saved   : {model_path}")
    print(f"  Metrics saved : {metrics_dir / 'evaluation.json'}")


if __name__ == "__main__":
    main()
