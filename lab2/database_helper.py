"""
Low-level database helpers (SQL only). Business logic lives elsewhere.
"""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from typing import Any, Iterable, Optional

DB_PATH = "database.db"


@contextmanager
def get_connection(db_path: str = DB_PATH):
    conn = sqlite3.connect(db_path)
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def execute(query: str, params: Iterable[Any] = (), db_path: str = DB_PATH) -> None:
    """Execute a write query."""
    with get_connection(db_path) as conn:
        conn.execute(query, tuple(params))


def fetch_one(query: str, params: Iterable[Any] = (), db_path: str = DB_PATH) -> Optional[sqlite3.Row]:
    """Fetch a single row."""
    with get_connection(db_path) as conn:
        conn.row_factory = sqlite3.Row
        cur = conn.execute(query, tuple(params))
        return cur.fetchone()


def fetch_all(query: str, params: Iterable[Any] = (), db_path: str = DB_PATH):
    """Fetch multiple rows."""
    with get_connection(db_path) as conn:
        conn.row_factory = sqlite3.Row
        cur = conn.execute(query, tuple(params))
        return cur.fetchall()
