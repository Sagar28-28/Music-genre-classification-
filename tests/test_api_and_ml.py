"""Unit tests for SONIC AI SQLite repository, label formatting, and disconnected CNN safety."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from backend.app.database.repository import AnalysisHistoryRepository
from ml.inference import DEFAULT_CLASSES, GenreCNNClassifier, format_genre_label


class TestHistoryRepository(unittest.TestCase):
    def test_crud_and_filtering(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            repo = AnalysisHistoryRepository(Path(tmp) / "test.sqlite")
            sample = {
                "id": "rec-001",
                "filename": "midnight_sax.wav",
                "file_size_bytes": 124500,
                "predicted_genre": "Jazz",
                "confidence": 0.88,
                "probabilities": {"jazz": 0.88, "blues": 0.12},
                "audio_duration_seconds": 30.0,
                "analysis_duration_ms": 145,
                "model_source": "test",
                "created_at": "2026-12-20T12:00:00+00:00",
            }
            repo.save(sample)
            self.assertEqual(len(repo.list()), 1)
            self.assertEqual(len(repo.list(genre="jazz")), 1)
            self.assertEqual(len(repo.list(genre="metal")), 0)
            self.assertEqual(len(repo.list(search="midnight")), 1)
            self.assertEqual(repo.get("rec-001")["predicted_genre"], "Jazz")
            self.assertTrue(repo.delete("rec-001"))
            self.assertIsNone(repo.get("rec-001"))
            repo.save(sample)
            self.assertEqual(repo.clear(), 1)
            self.assertEqual(len(repo.list()), 0)

    def test_sql_injection_safety(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            repo = AnalysisHistoryRepository(Path(tmp) / "sqli.sqlite")
            self.assertEqual(repo.list(search="' OR '1'='1"), [])
            self.assertEqual(repo.list(genre="jazz' OR '1'='1"), [])


class TestClassifierDisconnected(unittest.TestCase):
    def test_missing_model_never_fabricates_prediction(self) -> None:
        clf = GenreCNNClassifier(model_path=Path("nonexistent_dir/missing.keras"))
        self.assertFalse(clf.load())
        self.assertFalse(clf.is_loaded)
        self.assertEqual(len(DEFAULT_CLASSES), 10)
        with self.assertRaises(RuntimeError):
            clf.predict(Path("dummy.wav"))

    def test_display_label_formatting(self) -> None:
        self.assertEqual(format_genre_label("hiphop"), "Hip-Hop")
        self.assertEqual(format_genre_label("jazz"), "Jazz")
        self.assertEqual(format_genre_label("classical"), "Classical")


if __name__ == "__main__":
    unittest.main()
