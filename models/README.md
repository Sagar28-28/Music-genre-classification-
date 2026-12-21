# SONIC AI Trained Model Artifacts

Place your trained Keras CNN model and companion metadata files in this directory:

- `music_genre_cnn.keras` — Trained 4-block 2D CNN (`128 × 130 × 1` Mel-spectrogram input, 10 softmax classes).
- `class_labels.json` *(optional)* — Ordered JSON list of the 10 class names matching training output indices.
- `norm_params.json` *(optional)* — JSON object containing training set statistics, e.g. `{"mean": -38.4, "std": 16.2}`.

After placing the model artifact, start the FastAPI service (`uvicorn backend.app.main:app --reload`) and point `FASTAPI_URL` to it.

If you need to train the model from your GTZAN dataset folder, run:

```bash
python ml/train_gtzan_cnn.py --data_dir path/to/gtzan/genres_original --epochs 40
```

This automatically deduplicates exact audio files, splits by track to prevent data leakage, computes normalization statistics from the training split only, and writes `models/music_genre_cnn.keras`, `models/class_labels.json`, `models/norm_params.json`, and `outputs/metrics/evaluation.json`.
