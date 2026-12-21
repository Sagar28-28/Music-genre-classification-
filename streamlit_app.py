"""SONIC AI — Streamlit Community Cloud Entry Point.

Deploy this file (`streamlit_app.py`) as the Main file path on Streamlit Cloud
instead of `backend/app/main.py` (which is the FastAPI REST backend).
"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import numpy as np
import pandas as pd
import streamlit as st

ROOT_DIR = Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.app.database.repository import AnalysisHistoryRepository
from ml.inference import DEFAULT_CLASSES, GenreCNNClassifier, format_genre_label

# Optional visualization & audio DSP libraries (graceful fallback if unavailable)
try:
    import matplotlib.pyplot as plt  # type: ignore

    HAS_MATPLOTLIB = True
except Exception:
    plt = None
    HAS_MATPLOTLIB = False

try:
    import librosa  # type: ignore
    import librosa.display  # type: ignore

    HAS_LIBROSA = True
except Exception:
    librosa = None
    HAS_LIBROSA = False

MODEL_PATH = Path(os.getenv("MODEL_PATH", str(ROOT_DIR / "models" / "music_genre_cnn.keras")))
MODEL_LABELS_PATH = Path(os.getenv("MODEL_LABELS_PATH", str(ROOT_DIR / "models" / "class_labels.json")))
MODEL_NORM_PATH = Path(os.getenv("MODEL_NORM_PATH", str(ROOT_DIR / "models" / "norm_params.json")))
METRICS_PATH = Path(os.getenv("METRICS_PATH", str(ROOT_DIR / "outputs" / "metrics" / "evaluation.json")))
DATABASE_PATH = Path(os.getenv("DATABASE_PATH", str(ROOT_DIR / "data" / "sonic_ai.sqlite")))
MAX_UPLOAD_MB = max(1, min(100, int(os.getenv("MAX_UPLOAD_MB", "25"))))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024
ALLOWED_EXTENSIONS = {".wav", ".mp3", ".flac", ".ogg"}

GENRE_DETAILS: list[dict[str, Any]] = [
    {
        "id": "blues",
        "name": "Blues",
        "unique": 100,
        "original": 100,
        "tempo": "70–115 BPM",
        "mood": "Soulful, reflective, gritty",
        "instruments": "Electric guitar · Harmonica · Upright bass · Snare kit · Vocals",
        "description": "Expressive vocal and guitar phrasing built on twelve-bar harmonic progressions and bent blue notes.",
        "spectral": "Concentrated low-mid harmonics with expressive pitch-bend modulation.",
    },
    {
        "id": "classical",
        "name": "Classical",
        "unique": 100,
        "original": 100,
        "tempo": "55–160 BPM",
        "mood": "Refined, contemplative, majestic",
        "instruments": "Violin & cello · Grand piano · Woodwinds · French horn · Timpani",
        "description": "Orchestral and chamber compositions spanning wide dynamic and harmonic ranges without quantized percussion.",
        "spectral": "Clean harmonic bands with low high-frequency transient density.",
    },
    {
        "id": "country",
        "name": "Country",
        "unique": 99,
        "original": 100,
        "tempo": "85–135 BPM",
        "mood": "Warm, nostalgic, earnest",
        "instruments": "Acoustic guitar · Pedal steel · Fiddle · Banjo · Bass guitar",
        "description": "Story-driven acoustic instrumentation with bright plucked strings and steady backbeats.",
        "spectral": "Balanced acoustic mids with sharp plucked-string upper transients.",
    },
    {
        "id": "disco",
        "name": "Disco",
        "unique": 98,
        "original": 100,
        "tempo": "115–130 BPM",
        "mood": "Energetic, uplifting, groovy",
        "instruments": "Drum machine & kit · Electric bass · Analog synth · Rhythm guitar · Strings",
        "description": "Dance-floor rhythms anchored by four-on-the-floor kick drums and bright syncopated bass.",
        "spectral": "Periodic low-end pulses and luminous high-frequency hi-hat shimmer.",
    },
    {
        "id": "hiphop",
        "name": "Hip-Hop",
        "unique": 96,
        "original": 100,
        "tempo": "80–110 BPM",
        "mood": "Confident, rhythmic, assertive",
        "instruments": "Sampler & MPC · 808 sub-bass · Turntables · Drum kit · Synthesizer",
        "description": "Percussive rhythmic speech layered over deep sub-bass loops and sampled breakbeats.",
        "spectral": "Dense low-frequency energy with sharp mid-high percussive spikes.",
    },
    {
        "id": "jazz",
        "name": "Jazz",
        "unique": 99,
        "original": 100,
        "tempo": "75–180 BPM",
        "mood": "Sophisticated, fluid, intimate",
        "instruments": "Saxophone · Trumpet · Upright bass · Archtop guitar · Piano & brushes",
        "description": "Improvisational harmony driven by swung rhythms, extended chords, and brass interplay.",
        "spectral": "Nuanced harmonic movement and shimmering ride-cymbal upper energy.",
    },
    {
        "id": "metal",
        "name": "Metal",
        "unique": 100,
        "original": 100,
        "tempo": "110–190 BPM",
        "mood": "Intense, driving, forceful",
        "instruments": "Distorted electric guitar · Heavy bass · Double-bass drums · Crash cymbals",
        "description": "High-gain distorted guitars, rapid double-kick drumming, and dense broadband spectral energy.",
        "spectral": "Broadband sustained energy with saturated upper-mid harmonic density.",
    },
    {
        "id": "pop",
        "name": "Pop",
        "unique": 96,
        "original": 100,
        "tempo": "95–130 BPM",
        "mood": "Bright, accessible, vibrant",
        "instruments": "Synthesizers · Drum programming · Lead vocals · Electric bass · Piano",
        "description": "Polished hook-driven arrangements with balanced modern vocal production.",
        "spectral": "Evenly distributed spectrum optimized for vocal clarity and punch.",
    },
    {
        "id": "reggae",
        "name": "Reggae",
        "unique": 98,
        "original": 100,
        "tempo": "65–95 BPM",
        "mood": "Relaxed, warm, grounded",
        "instruments": "Bass guitar · Rhythm guitar · Hammond organ · Rimshot drums · Percussion",
        "description": "Laid-back offbeat guitar skanks anchored by deep melodic basslines and spacious mix decay.",
        "spectral": "Heavy sub-bass foundation with sparse crisp offbeat mid-high hits.",
    },
    {
        "id": "rock",
        "name": "Rock",
        "unique": 100,
        "original": 100,
        "tempo": "95–145 BPM",
        "mood": "Anthemic, raw, energetic",
        "instruments": "Electric guitar · Acoustic drum kit · Bass guitar · Keys · Lead vocals",
        "description": "Guitar-driven backbeats blending raw dynamic rhythm sections with anthemic melodies.",
        "spectral": "Strong midrange guitar presence with energetic live cymbal transients.",
    },
]

ARCHITECTURE_LAYERS = [
    ("01", "Input Audio", "22,050 Hz mono waveform (3s segments)"),
    ("02", "Audio Preprocessing", "Resampling, peak normalization & framing"),
    ("03", "Mel-Spectrogram", "128 Mel bins × 130 frames (log-dB scaled)"),
    ("04", "Convolutional Block 1", "Conv2D(32, 3×3) + BatchNorm + ReLU + MaxPool + Dropout"),
    ("05", "Convolutional Block 2", "Conv2D(64, 3×3) + BatchNorm + ReLU + MaxPool + Dropout"),
    ("06", "Convolutional Block 3", "Conv2D(128, 3×3) + BatchNorm + ReLU + MaxPool + Dropout"),
    ("07", "Convolutional Block 4", "Conv2D(256, 3×3) + BatchNorm + ReLU + MaxPool + Dropout"),
    ("08", "Global Average Pooling", "Spatial feature map aggregation (256-dim vector)"),
    ("09", "Dense Layer", "Fully connected representation + Dropout"),
    ("10", "Softmax Output", "10-class probability distribution"),
    ("11", "Predicted Music Genre", "Argmax genre label with confidence score"),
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


@st.cache_resource(show_spinner=False)
def get_classifier() -> GenreCNNClassifier:
    clf = GenreCNNClassifier(
        model_path=MODEL_PATH,
        labels_path=MODEL_LABELS_PATH,
        norm_path=MODEL_NORM_PATH,
    )
    clf.load()
    return clf


@st.cache_resource(show_spinner=False)
def get_history_repo() -> AnalysisHistoryRepository:
    return AnalysisHistoryRepository(DATABASE_PATH)


def load_evaluation_metrics() -> Optional[dict[str, Any]]:
    if not METRICS_PATH.is_file():
        return None
    try:
        data = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def apply_theme() -> None:
    st.markdown(
        """
        <style>
          .stApp {
            background-color: #080A12;
            color: #F7F7FF;
          }
          section[data-testid="stSidebar"] {
            background-color: #101321;
            border-right: 1px solid rgba(255,255,255,0.08);
          }
          .sonic-hero-title {
            font-size: 2.6rem;
            font-weight: 700;
            line-height: 1.12;
            letter-spacing: -0.02em;
            color: #F7F7FF;
            margin-bottom: 0.75rem;
          }
          .sonic-gradient {
            background: linear-gradient(120deg, #9B7BFF 0%, #39D5FF 100%);
            -webkit-background-clip: text;
            background-clip: text;
            color: transparent;
          }
          .sonic-card {
            background-color: #15192A;
            border: 1px solid rgba(255,255,255,0.08);
            border-radius: 14px;
            padding: 1.15rem 1.25rem;
            margin-bottom: 0.85rem;
          }
          .sonic-muted {
            color: #9298B0;
            font-size: 0.9rem;
          }
          .sonic-stat-value {
            font-size: 1.9rem;
            font-weight: 700;
            color: #F7F7FF;
            font-variant-numeric: tabular-nums;
          }
          .sonic-stat-label {
            font-size: 0.82rem;
            color: #9298B0;
            margin-top: 0.25rem;
          }
        </style>
        """,
        unsafe_allow_html=True,
    )


def render_home(classifier: GenreCNNClassifier) -> None:
    st.markdown(
        """
        <div style="padding: 1.25rem 0 1.5rem 0;">
          <p class="sonic-muted">GTZAN Music Genre Dataset &nbsp;·&nbsp; 4-Block 2D Convolutional Neural Network</p>
          <div class="sonic-hero-title">
            Every Sound Has a Story.<br/>
            <span class="sonic-gradient">Discover Its Genre with AI.</span>
          </div>
          <p class="sonic-muted" style="max-width: 44rem; font-size: 1rem;">
            An intelligent music classification platform that transforms audio into meaningful musical insights using Mel-spectrogram analysis and deep learning.
          </p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    if classifier.is_loaded:
        st.success("Trained 4-block 2D CNN model is loaded and ready for live inference.")
    else:
        st.warning("Machine learning model not connected. Place `models/music_genre_cnn.keras` in the repository to enable live predictions.")

    st.subheader("GTZAN Dataset Statistics")
    st.caption("Dataset composition after exact duplicate exclusion. Model performance metrics are shown separately on the Model Performance page.")

    c1, c2, c3, c4 = st.columns(4)
    for col, (val, label) in zip(
        (c1, c2, c3, c4),
        [
            ("10", "Music Genres"),
            ("1,000", "Original Recordings"),
            ("986", "Unique Tracks"),
            ("9,860", "Spectrogram Segments (128×130)"),
        ],
    ):
        with col:
            st.markdown(
                f"""
                <div class="sonic-card">
                  <div class="sonic-stat-value">{val}</div>
                  <div class="sonic-stat-label">{label}</div>
                </div>
                """,
                unsafe_allow_html=True,
            )

    st.subheader("How SONIC AI Works")
    steps = st.columns(4)
    workflow = [
        ("01", "Upload Audio", "WAV, MP3, FLAC, or OGG validated for format, magic bytes, and size."),
        ("02", "Mel-Spectrogram", "Resampled to 22,050 Hz and transformed into 128 × 130 log-Mel tensors."),
        ("03", "2D CNN Inference", "4 convolutional blocks extract timbre, rhythm, and harmonic features."),
        ("04", "Visualize & Save", "Inspect class probabilities and save completed predictions to SQLite."),
    ]
    for col, (num, title, desc) in zip(steps, workflow):
        with col:
            st.markdown(
                f"""
                <div class="sonic-card">
                  <div style="color:#9B7BFF;font-size:0.78rem;font-weight:600;">{num}</div>
                  <div style="font-weight:600;margin:0.3rem 0;">{title}</div>
                  <div class="sonic-muted" style="font-size:0.84rem;">{desc}</div>
                </div>
                """,
                unsafe_allow_html=True,
            )


def render_analyzer(classifier: GenreCNNClassifier, repo: AnalysisHistoryRepository) -> None:
    st.title("Music Analyzer")
    st.caption("Upload an audio recording to inspect real waveform & Mel-spectrogram features and run CNN inference when the trained model is connected.")

    uploaded = st.file_uploader(
        "Upload audio file (WAV, MP3, FLAC, OGG)",
        type=["wav", "mp3", "flac", "ogg"],
        help=f"Maximum upload size: {MAX_UPLOAD_MB} MB",
    )

    if uploaded is None:
        st.info("Upload a WAV, MP3, FLAC, or OGG track above to inspect its acoustic waveform and Mel-spectrogram.")
        return

    raw_bytes = uploaded.getvalue()
    original_name = Path(uploaded.name.replace("\\", "/")).name
    ext = Path(original_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        st.error("Unsupported audio format. Allowed formats: WAV, MP3, FLAC, OGG.")
        return
    if len(raw_bytes) == 0:
        st.error("Uploaded audio file is empty.")
        return
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        st.error(f"File exceeds the {MAX_UPLOAD_MB} MB upload limit.")
        return
    if not is_valid_audio_signature(raw_bytes, ext):
        st.error(f"Invalid or corrupted {ext[1:].upper()} audio header.")
        return

    col_meta1, col_meta2, col_meta3 = st.columns(3)
    col_meta1.metric("Filename", original_name)
    col_meta2.metric("File Size", f"{len(raw_bytes) / 1024:.1f} KB")
    col_meta3.metric("Format", ext[1:].upper())

    mime_map = {
        ".wav": "audio/wav",
        ".mp3": "audio/mpeg",
        ".flac": "audio/flac",
        ".ogg": "audio/ogg",
    }
    st.audio(raw_bytes, format=mime_map.get(ext, "audio/wav"))

    tmp_path: Optional[Path] = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(raw_bytes)
            tmp_path = Path(tmp.name)

        if HAS_LIBROSA and HAS_MATPLOTLIB:
            try:
                signal, sr = librosa.load(str(tmp_path), sr=22050, mono=True)
                duration = float(len(signal) / sr) if sr > 0 else 0.0
                st.caption(f"Decoded duration: **{duration:.2f}s** · Sample rate: **{sr} Hz** · Samples: **{len(signal):,}**")

                c_wave, c_spec = st.columns(2)
                with c_wave:
                    st.markdown("**Audio Waveform**")
                    fig, ax = plt.subplots(figsize=(6, 2.8), facecolor="#15192A")
                    ax.set_facecolor("#080A12")
                    time_axis = np.linspace(0, duration, num=len(signal)) if len(signal) > 0 else np.array([0.0])
                    ax.plot(time_axis, signal, color="#39D5FF", linewidth=0.5, alpha=0.9)
                    ax.set_xlabel("Time (s)", color="#9298B0", fontsize=8)
                    ax.set_ylabel("Amplitude", color="#9298B0", fontsize=8)
                    ax.tick_params(colors="#9298B0", labelsize=7)
                    for spine in ax.spines.values():
                        spine.set_color("#2A304A")
                    fig.tight_layout()
                    st.pyplot(fig, use_container_width=True)
                    plt.close(fig)

                with c_spec:
                    st.markdown("**Log-Mel Spectrogram (128 Mel Bins)**")
                    mel = librosa.feature.melspectrogram(y=signal, sr=sr, n_fft=2048, hop_length=512, n_mels=128)
                    mel_db = librosa.power_to_db(mel, ref=np.max)
                    fig2, ax2 = plt.subplots(figsize=(6, 2.8), facecolor="#15192A")
                    ax2.set_facecolor("#080A12")
                    img = librosa.display.specshow(
                        mel_db, sr=sr, hop_length=512, x_axis="time", y_axis="mel", ax=ax2, cmap="magma"
                    )
                    ax2.tick_params(colors="#9298B0", labelsize=7)
                    ax2.set_xlabel("Time (s)", color="#9298B0", fontsize=8)
                    ax2.set_ylabel("Frequency (Hz)", color="#9298B0", fontsize=8)
                    cbar = fig2.colorbar(img, ax=ax2, format="%+2.0f dB")
                    cbar.ax.tick_params(colors="#9298B0", labelsize=7)
                    fig2.tight_layout()
                    st.pyplot(fig2, use_container_width=True)
                    plt.close(fig2)
            except Exception as exc:
                st.warning(f"Could not decode audio preview with Librosa: {exc}")
        else:
            st.info("Install `librosa` and `matplotlib` from `requirements.txt` to enable waveform and Mel-spectrogram plots.")

        if st.button("Analyze Music", type="primary"):
            if not classifier.is_loaded:
                st.error(
                    "Machine learning model not connected. Please configure the model backend.\n\n"
                    f"Expected model file: `{MODEL_PATH}`"
                )
                return

            safe_name = "".join(ch for ch in original_name if ch.isalnum() or ch in "._-") or f"upload{ext}"
            with st.spinner("Running 4-block 2D CNN inference on Mel-spectrogram segments..."):
                started = time.perf_counter()
                try:
                    result = classifier.predict(tmp_path)
                    elapsed_ms = int((time.perf_counter() - started) * 1000)
                except Exception as exc:
                    st.error(f"Audio processing failed: {exc}")
                    return

            record = {
                "id": str(uuid.uuid4()),
                "filename": safe_name,
                "file_size_bytes": len(raw_bytes),
                "predicted_genre": result["predicted_genre"],
                "confidence": result["confidence"],
                "probabilities": result["probabilities"],
                "audio_duration_seconds": result["audio_duration_seconds"],
                "analysis_duration_ms": elapsed_ms,
                "model_source": "cnn-streamlit",
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            repo.save(record)

            st.success(f"Predicted Genre: **{result['predicted_genre']}** ({result['confidence'] * 100:.1f}% confidence · {elapsed_ms} ms)")

            probs_df = pd.DataFrame(
                [
                    {"Genre": format_genre_label(k), "Probability (%)": round(v * 100, 2)}
                    for k, v in result["probabilities"].items()
                ]
            ).sort_values("Probability (%)", ascending=False)
            st.bar_chart(probs_df.set_index("Genre"), use_container_width=True)
    finally:
        if tmp_path and tmp_path.exists():
            tmp_path.unlink(missing_ok=True)


def render_genres() -> None:
    st.title("Genre Explorer")
    st.caption("Explore all ten GTZAN music genres, acoustic profiles, and unique track counts.")

    cols = st.columns(2)
    for idx, genre in enumerate(GENRE_DETAILS):
        with cols[idx % 2]:
            st.markdown(
                f"""
                <div class="sonic-card">
                  <div style="display:flex;justify-content:space-between;align-items:baseline;">
                    <span style="font-size:1.1rem;font-weight:700;color:#F7F7FF;">{genre['name']}</span>
                    <span class="sonic-muted" style="font-size:0.8rem;">{genre['unique']}/{genre['original']} unique · {genre['tempo']}</span>
                  </div>
                  <p class="sonic-muted" style="margin:0.45rem 0;">{genre['description']}</p>
                  <p style="font-size:0.82rem;color:#C6CCE2;margin:0.25rem 0;"><strong>Instruments:</strong> {genre['instruments']}</p>
                  <p style="font-size:0.82rem;color:#9298B0;margin:0;"><strong>Mood:</strong> {genre['mood']}</p>
                </div>
                """,
                unsafe_allow_html=True,
            )

    st.subheader("Unique Track Distribution Across GTZAN")
    dist_df = pd.DataFrame(
        [{"Genre": g["name"], "Unique Tracks": g["unique"]} for g in GENRE_DETAILS]
    ).set_index("Genre")
    st.bar_chart(dist_df, use_container_width=True)


def render_insights(repo: AnalysisHistoryRepository) -> None:
    st.title("AI Insights")
    st.caption("Statistics computed exclusively from saved SQLite analysis records.")

    records = repo.list(sort="desc")
    if not records:
        st.info("No analysis records yet. Run predictions with the trained CNN model in Music Analyzer to populate insights.")
        return

    df = pd.DataFrame(records)
    top_genre = df["predicted_genre"].mode().iloc[0]
    avg_conf = float(df["confidence"].mean() * 100)

    c1, c2, c3 = st.columns(3)
    c1.metric("Total Analyses", len(df))
    c2.metric("Most Predicted Genre", top_genre)
    c3.metric("Average Confidence", f"{avg_conf:.1f}%")

    st.subheader("Genre Distribution")
    st.bar_chart(df["predicted_genre"].value_counts(), use_container_width=True)

    st.subheader("Recent Activity")
    st.dataframe(
        df[["filename", "predicted_genre", "confidence", "audio_duration_seconds", "created_at"]],
        use_container_width=True,
    )


def render_model_performance(classifier: GenreCNNClassifier) -> None:
    st.title("Model Performance")
    st.caption("Verified CNN architecture specifications and genuine test-set evaluation metrics.")

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Architecture", "4-block 2D CNN")
    c2.metric("Input Shape", "128 × 130 × 1")
    c3.metric("Classes", str(len(DEFAULT_CLASSES)))
    c4.metric("Unique Tracks", "986")

    metrics = load_evaluation_metrics()
    if not metrics:
        st.warning(
            "Evaluation results not available. Export real test-split evaluation metrics to "
            "`outputs/metrics/evaluation.json` to display accuracy, precision, recall, F1-score, training curves, and confusion matrix."
        )
    else:
        m1, m2, m3, m4 = st.columns(4)
        m1.metric("Test Accuracy", f"{float(metrics.get('test_accuracy', 0)) * 100:.1f}%")
        m2.metric("Precision", f"{float(metrics.get('precision', 0)) * 100:.1f}%")
        m3.metric("Recall", f"{float(metrics.get('recall', 0)) * 100:.1f}%")
        m4.metric("F1-Score", f"{float(metrics.get('f1_score', 0)) * 100:.1f}%")

        history = metrics.get("history")
        if isinstance(history, dict) and history.get("epochs"):
            st.subheader("Training & Validation Curves")
            curve_df = pd.DataFrame(
                {
                    "Epoch": history["epochs"],
                    "Train Accuracy": history.get("train_accuracy", []),
                    "Validation Accuracy": history.get("val_accuracy", []),
                    "Train Loss": history.get("train_loss", []),
                    "Validation Loss": history.get("val_loss", []),
                }
            ).set_index("Epoch")
            st.line_chart(curve_df[["Train Accuracy", "Validation Accuracy"]], use_container_width=True)
            st.line_chart(curve_df[["Train Loss", "Validation Loss"]], use_container_width=True)

        report = metrics.get("classification_report")
        if isinstance(report, list) and report:
            st.subheader("Per-Genre Classification Report")
            st.dataframe(pd.DataFrame(report), use_container_width=True)

    st.subheader("4-Block 2D CNN Architecture Pipeline")
    for num, name, detail in ARCHITECTURE_LAYERS:
        st.markdown(
            f"""
            <div class="sonic-card" style="padding:0.75rem 1rem;margin-bottom:0.45rem;display:flex;justify-content:space-between;gap:1rem;">
              <span><strong style="color:#9B7BFF;">{num}</strong> &nbsp; <strong>{name}</strong></span>
              <span class="sonic-muted" style="font-size:0.84rem;">{detail}</span>
            </div>
            """,
            unsafe_allow_html=True,
        )

    if not classifier.is_loaded:
        st.info(classifier.load_error or "Model file not found.")


def render_history(repo: AnalysisHistoryRepository) -> None:
    st.title("Analysis History")
    st.caption("Search, filter, inspect, or remove saved predictions stored in SQLite.")

    c_search, c_genre, c_sort = st.columns([2, 1, 1])
    search = c_search.text_input("Search filename or genre", "")
    genre = c_genre.selectbox("Filter by genre", ["all"] + [g["name"] for g in GENRE_DETAILS])
    sort_choice = c_sort.selectbox("Sort order", ["desc", "asc"], format_func=lambda s: "Newest first" if s == "desc" else "Oldest first")

    records = repo.list(genre=genre, search=search or None, sort=sort_choice)
    if not records:
        st.info("No history records found.")
        return

    st.dataframe(
        pd.DataFrame(records)[["id", "filename", "predicted_genre", "confidence", "audio_duration_seconds", "created_at"]],
        use_container_width=True,
    )

    if st.button("Clear All History"):
        deleted = repo.clear()
        st.success(f"Deleted {deleted} analysis record(s).")
        st.rerun()


def render_about(classifier: GenreCNNClassifier) -> None:
    st.title("About SONIC AI")
    st.write(
        "Music libraries contain large collections of audio recordings that require organization and categorization. "
        "SONIC AI explores automated music genre classification using 128 × 130 Mel-spectrogram features and a 4-block 2D CNN "
        "trained on the GTZAN Music Genre Dataset."
    )
    st.subheader("System Diagnostics")
    st.json(
        {
            "entry_point": "streamlit_app.py",
            "model_path": str(MODEL_PATH),
            "model_file_present": MODEL_PATH.is_file(),
            "model_loaded": classifier.is_loaded,
            "model_error": classifier.load_error,
            "librosa_available": HAS_LIBROSA,
            "matplotlib_available": HAS_MATPLOTLIB,
            "metrics_file_present": METRICS_PATH.is_file(),
            "database_path": str(DATABASE_PATH),
        }
    )


def main() -> None:
    st.set_page_config(
        page_title="SONIC AI — Music Genre Classification",
        page_icon="🎧",
        layout="wide",
        initial_sidebar_state="expanded",
    )
    apply_theme()

    classifier = get_classifier()
    repo = get_history_repo()

    st.sidebar.markdown("## SONIC AI")
    st.sidebar.caption("Discover the Intelligence Behind Every Sound.")
    page = st.sidebar.radio(
        "Navigation",
        [
            "Home",
            "Music Analyzer",
            "Genre Explorer",
            "AI Insights",
            "Model Performance",
            "Analysis History",
            "About & Status",
        ],
    )

    st.sidebar.divider()
    if classifier.is_loaded:
        st.sidebar.success("ML Model: Connected")
    else:
        st.sidebar.warning("ML Model: Not connected")
    st.sidebar.caption("Deploy `streamlit_app.py` (not `backend/app/main.py`).")

    if page == "Home":
        render_home(classifier)
    elif page == "Music Analyzer":
        render_analyzer(classifier, repo)
    elif page == "Genre Explorer":
        render_genres()
    elif page == "AI Insights":
        render_insights(repo)
    elif page == "Model Performance":
        render_model_performance(classifier)
    elif page == "Analysis History":
        render_history(repo)
    elif page == "About & Status":
        render_about(classifier)


if __name__ == "__main__":
    main()
