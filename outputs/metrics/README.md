# Model Evaluation Metrics

Place your verified test-set evaluation output at:

`outputs/metrics/evaluation.json`

Expected JSON shape:

```json
{
  "test_accuracy": 0.0,
  "precision": 0.0,
  "recall": 0.0,
  "f1_score": 0.0,
  "history": {
    "epochs": [1, 2],
    "train_accuracy": [0.0, 0.0],
    "val_accuracy": [0.0, 0.0],
    "train_loss": [0.0, 0.0],
    "val_loss": [0.0, 0.0]
  },
  "confusion_matrix": {
    "labels": ["blues", "classical", "country", "disco", "hiphop", "jazz", "metal", "pop", "reggae", "rock"],
    "matrix": []
  },
  "classification_report": [
    { "genre": "blues", "precision": 0.0, "recall": 0.0, "f1_score": 0.0, "support": 10 }
  ]
}
```

Replace placeholder zeroes strictly with real measured outputs from your GTZAN test split.
