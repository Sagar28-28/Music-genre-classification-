# SONIC AI

**Discover the Intelligence Behind Every Sound.**

SONIC AI is a full-stack music genre classification and audio intelligence platform built on the **GTZAN Music Genre Dataset** and designed for a custom-trained **4-block 2D Convolutional Neural Network (CNN)** using 128 × 130 log-Mel spectrograms.

---

## Key Features

- **8 Complete Views**: Home, Music Analyzer, Genre Explorer, AI Insights, Model Performance, Analysis History, About, and Settings.
- **Real Client-Side Audio Signal Inspection**: Upload WAV, MP3, FLAC, or OGG files to compute genuine waveform envelopes, RMS energy, peak amplitude, and log-Mel spectrograms directly in the browser via Web Audio API FFT.
- **Honest ML Integration**: Never fabricates predictions, random probabilities, or fake evaluation metrics. Clearly reports `"Machine learning model not connected. Please configure the model backend."` when the trained Keras artifact is unavailable.
- **Dual Backend Architecture**:
  - Live Node/Express full-stack server (`server.ts`) with parameterized SQLite (`node:sqlite`) persistence serving the Vite React workspace on port `3000`.
  - Complete Python **FastAPI** inference service (`backend/app/main.py`) with single-load TensorFlow/Keras CNN lifecycle (`ml/inference.py`) and identical Librosa preprocessing (`ml/preprocessing.py`).
- **Dual-Theme Design System**: Refined dark obsidian (`#080A12`) and crisp light mode with selectable accent palettes, persisted locally.

---

## Dataset Foundation (GTZAN)

| Metric | Value | Notes |
| --- | ---: | --- |
| Genres | 10 | Blues, Classical, Country, Disco, Hip-Hop, Jazz, Metal, Pop, Reggae, Rock |
| Original Recordings | 1,000 | 30-second audio excerpts (100 per genre) |
| Unique Tracks | 986 | After exact audio duplicate removal (14 removed) |
| Spectrogram Segments | 9,860 | 3-second segments mapped to `128 × 130` Mel-spectrograms |

---

## Project Structure

```text
sonic-ai/
├── src/                    # React + TypeScript + Vite frontend
│   ├── components/         # AppShell, AudioCanvas, GenreArtwork, SonicLogo, Toast
│   ├── data/               # Client-side visual asset map
│   ├── hooks/              # Theme & preference provider
│   ├── pages/              # Home, Analyzer, Genres, Insights, Model, History, About, Settings
│   ├── services/           # Centralized typed REST API client
│   ├── types/              # Shared TypeScript interfaces
│   └── utils/              # Real Web Audio FFT waveform & Mel-spectrogram preview
├── server/                 # Shared server-side GTZAN genre metadata
├── server.ts               # Express + SQLite full-stack server & FastAPI proxy bridge
├── backend/
│   ├── app/
│   │   ├── core/config.py  # Environment configuration
│   │   ├── database/       # Parameterized SQLite repository (PostgreSQL-ready)
│   │   └── main.py         # FastAPI endpoints & single-load CNN lifespan
│   └── requirements.txt
├── ml/
│   ├── preprocessing.py    # Librosa 128×130 Mel-spectrogram extraction
│   └── inference.py        # Keras 4-block 2D CNN wrapper
├── models/                 # Place music_genre_cnn.keras (+ optional class_labels/norm_params)
├── outputs/metrics/        # Place verified evaluation.json here
├── tests/                  # Automated backend & preprocessing unit tests
├── render.yaml             # Render deployment blueprint (FastAPI backend)
├── vercel.json             # Vercel deployment config (SPA frontend)
├── start_project.bat       # Windows one-click launcher
└── .env.example
```

---

## API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service, SQLite, FastAPI, and CNN model connectivity status |
| `GET` | `/api/model/info` | CNN architecture layers, input tensor shape, and load status |
| `GET` | `/api/model/metrics` | Verified test-split metrics from `outputs/metrics/evaluation.json` |
| `GET` | `/api/genres` | GTZAN 10-genre profiles and corpus statistics |
| `POST` | `/api/predict` | Multipart audio upload (`.wav`, `.mp3`, `.flac`, `.ogg`) for CNN inference |
| `GET` | `/api/history` | List saved predictions with optional `search`, `genre`, `sort` query params |
| `GET` | `/api/history/{id}` | Retrieve an individual saved analysis record |
| `DELETE` | `/api/history/{id}` | Delete a single record |
| `DELETE` | `/api/history` | Clear all analysis records |

---

## Local Setup & Execution

### Windows One-Click Startup

```bat
start_project.bat
```

### Manual Execution

**Frontend & Express API (port 3000):**
```bash
npm install
npm run dev
```

**Python FastAPI ML Backend (port 8000):**
```bash
python -m venv venv
venv\Scripts\activate      # macOS/Linux: source venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

To connect the Express workspace server to FastAPI, set:
```env
FASTAPI_URL=http://127.0.0.1:8000
MODEL_PATH=models/music_genre_cnn.keras
```

---

## Connecting the Trained CNN Model

1. Place your trained Keras model at `models/music_genre_cnn.keras`.
2. *(Optional)* Add `models/class_labels.json` if your output order differs from alphabetical GTZAN order.
3. *(Optional)* Add `models/norm_params.json` (`{"mean": ..., "std": ...}`) to apply exact training normalization.
4. *(Optional)* Save real test evaluation results to `outputs/metrics/evaluation.json` to populate the Model Performance charts.

If the model artifact is hosted externally (for example, S3, GCS, or Hugging Face Hub) due to deployment size limits, download it into `models/music_genre_cnn.keras` during your backend container startup before launching `uvicorn`.

---

## Deployment Notes

- **Streamlit Community Cloud**:
  1. Push `streamlit_app.py`, `requirements.txt`, and `packages.txt` to your GitHub repository.
  2. In Streamlit Cloud, open **App Settings** and set **Main file path** to `streamlit_app.py` (do **not** use `backend/app/main.py`, which is the FastAPI REST server).
  3. Reboot/redeploy the app. Place your trained `models/music_genre_cnn.keras` and optional `outputs/metrics/evaluation.json` in the repo (or download them at runtime) to enable live predictions and evaluation charts.
- **Frontend (Vercel / Netlify)**: Build with `npm run build` (`dist/`). Configure API rewrites using `vercel.json`.
- **Backend (Render)**: Blueprint provided in `render.yaml` for Python FastAPI hosting.
- **Database (PostgreSQL)**: Swap `AnalysisHistoryRepository` in `backend/app/database/repository.py` with SQLAlchemy/PostgreSQL using a `DATABASE_URL` secret.
- *Note: Live cloud deployment has not been executed automatically; review environment variables and model hosting before publishing.*

---

## Screenshots

*(Add screenshots of Home, Music Analyzer, Genre Explorer, Model Performance, and AI Insights after running locally with your trained model.)*

## Limitations & Future Improvements

- GTZAN covers 10 Western late-20th-century genres with 30-second excerpts; hybrid or modern subgenres may overlap.
- Single-label softmax assumes one primary genre per track.
- Planned enhancements include multi-label tagging, FMA/MTG-Jamendo training, PostgreSQL persistence, and audio embedding similarity search.
