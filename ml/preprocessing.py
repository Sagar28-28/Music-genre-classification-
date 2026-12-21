"""Audio preprocessing utilities for SONIC AI GTZAN genre classification.

Ensures training and inference extract identical 128 x 130 log-Mel spectrogram
tensors compatible with the 4-block 2D CNN model.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import librosa
import numpy as np


@dataclass(frozen=True)
class AudioConfig:
    sample_rate: int = 22050
    segment_duration: float = 3.0
    n_mels: int = 128
    n_fft: int = 2048
    hop_length: int = 512
    target_frames: int = 130


DEFAULT_AUDIO_CONFIG = AudioConfig()


def load_audio_waveform(
    file_path: str | Path,
    config: AudioConfig = DEFAULT_AUDIO_CONFIG,
) -> tuple[np.ndarray, float]:
    """Load an audio file as mono float32 waveform resampled to config.sample_rate."""
    signal, sr = librosa.load(str(file_path), sr=config.sample_rate, mono=True)
    duration_seconds = float(len(signal) / sr) if sr > 0 else 0.0
    return signal.astype(np.float32), duration_seconds


def compute_mel_spectrogram(
    segment: np.ndarray,
    config: AudioConfig = DEFAULT_AUDIO_CONFIG,
) -> np.ndarray:
    """Compute a log-scaled Mel-spectrogram padded or cropped to (n_mels, target_frames)."""
    mel = librosa.feature.melspectrogram(
        y=segment,
        sr=config.sample_rate,
        n_fft=config.n_fft,
        hop_length=config.hop_length,
        n_mels=config.n_mels,
    )
    mel_db = librosa.power_to_db(mel, ref=np.max).astype(np.float32)

    frames = mel_db.shape[1]
    if frames < config.target_frames:
        pad_width = config.target_frames - frames
        mel_db = np.pad(mel_db, ((0, 0), (0, pad_width)), mode="constant", constant_values=mel_db.min())
    elif frames > config.target_frames:
        mel_db = mel_db[:, : config.target_frames]

    return mel_db


def normalize_spectrogram(
    spectrogram: np.ndarray,
    mean: Optional[float] = None,
    std: Optional[float] = None,
) -> np.ndarray:
    """Apply saved dataset normalization statistics, or per-sample min-max fallback if unspecified."""
    if mean is not None and std is not None and std > 1e-8:
        return ((spectrogram - mean) / std).astype(np.float32)

    min_val = float(spectrogram.min())
    max_val = float(spectrogram.max())
    span = max_val - min_val
    if span < 1e-8:
        return np.zeros_like(spectrogram, dtype=np.float32)
    return ((spectrogram - min_val) / span).astype(np.float32)


def extract_segments(
    file_path: str | Path,
    config: AudioConfig = DEFAULT_AUDIO_CONFIG,
    norm_mean: Optional[float] = None,
    norm_std: Optional[float] = None,
    max_segments: int = 10,
) -> tuple[np.ndarray, float]:
    """Slice an audio file into fixed 3-second segments and stack into (N, 128, 130, 1)."""
    signal, duration_seconds = load_audio_waveform(file_path, config)
    samples_per_segment = int(config.sample_rate * config.segment_duration)

    if len(signal) == 0:
        raise ValueError("Uploaded audio file contains no decodable samples.")

    if len(signal) < samples_per_segment:
        padded = np.pad(signal, (0, samples_per_segment - len(signal)), mode="constant")
        raw_segments = [padded]
    else:
        total_segments = max(1, math.floor(len(signal) / samples_per_segment))
        chosen = min(total_segments, max_segments)
        raw_segments = [
            signal[i * samples_per_segment : (i + 1) * samples_per_segment]
            for i in range(chosen)
        ]

    specs = []
    for seg in raw_segments:
        mel_db = compute_mel_spectrogram(seg, config)
        norm_spec = normalize_spectrogram(mel_db, mean=norm_mean, std=norm_std)
        specs.append(norm_spec[..., np.newaxis])

    batch = np.stack(specs, axis=0).astype(np.float32)
    return batch, duration_seconds
