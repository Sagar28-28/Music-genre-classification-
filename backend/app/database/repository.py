"""SQLite persistence layer for SONIC AI analysis history.

Structured as a clean repository class so SQLAlchemy/PostgreSQL can be
swapped in later without modifying route handlers.
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any, Optional


class AnalysisHistoryRepository:
    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS analysis_history (
                    id TEXT PRIMARY KEY,
                    filename TEXT NOT NULL,
                    file_size_bytes INTEGER NOT NULL,
                    predicted_genre TEXT NOT NULL,
                    confidence REAL NOT NULL,
                    probabilities_json TEXT NOT NULL,
                    audio_duration_seconds REAL,
                    analysis_duration_ms INTEGER,
                    model_source TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_analysis_history_created_at ON analysis_history(created_at DESC)"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_analysis_history_genre ON analysis_history(predicted_genre)"
            )

    @staticmethod
    def _serialize(row: sqlite3.Row) -> dict[str, Any]:
        try:
            probs = json.loads(row["probabilities_json"])
        except Exception:
            probs = {}
        return {
            "id": row["id"],
            "filename": row["filename"],
            "file_size_bytes": row["file_size_bytes"],
            "predicted_genre": row["predicted_genre"],
            "confidence": row["confidence"],
            "probabilities": probs,
            "audio_duration_seconds": row["audio_duration_seconds"],
            "analysis_duration_ms": row["analysis_duration_ms"],
            "model_source": row["model_source"],
            "created_at": row["created_at"],
        }

    def save(self, record: dict[str, Any]) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO analysis_history (
                    id, filename, file_size_bytes, predicted_genre, confidence,
                    probabilities_json, audio_duration_seconds, analysis_duration_ms,
                    model_source, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    record["id"],
                    record["filename"],
                    record["file_size_bytes"],
                    record["predicted_genre"],
                    record["confidence"],
                    json.dumps(record["probabilities"]),
                    record.get("audio_duration_seconds"),
                    record.get("analysis_duration_ms"),
                    record.get("model_source", "cnn-fastapi"),
                    record["created_at"],
                ),
            )

    def list(
        self,
        genre: Optional[str] = None,
        search: Optional[str] = None,
        sort: str = "desc",
    ) -> list[dict[str, Any]]:
        order = "ASC" if sort == "asc" else "DESC"
        conditions: list[str] = []
        params: list[Any] = []

        if genre and genre.lower() != "all":
            conditions.append("LOWER(predicted_genre) = ?")
            params.append(genre.lower())
        if search:
            like = f"%{search.lower()}%"
            conditions.append("(LOWER(filename) LIKE ? OR LOWER(predicted_genre) LIKE ? OR LOWER(id) LIKE ?)")
            params.extend([like, like, like])

        where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        query = f"SELECT * FROM analysis_history {where_sql} ORDER BY created_at {order}"
        with self._connect() as conn:
            rows = conn.execute(query, params).fetchall()
        return [self._serialize(row) for row in rows]

    def get(self, record_id: str) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM analysis_history WHERE id = ?", (record_id,)).fetchone()
        return self._serialize(row) if row else None

    def delete(self, record_id: str) -> bool:
        with self._connect() as conn:
            cursor = conn.execute("DELETE FROM analysis_history WHERE id = ?", (record_id,))
        return cursor.rowcount > 0

    def clear(self) -> int:
        with self._connect() as conn:
            cursor = conn.execute("DELETE FROM analysis_history")
        return cursor.rowcount
