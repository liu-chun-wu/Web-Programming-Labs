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


# SQL-only CRUD helpers (stubs). Implement with explicit SQL as needed.
def create_user(user: Any, db_path: str = DB_PATH) -> None:
    raise NotImplementedError("create_user not implemented yet.")


def find_user_by_email(email: str, db_path: str = DB_PATH) -> Optional[sqlite3.Row]:
    raise NotImplementedError("find_user_by_email not implemented yet.")


def update_user_password(email: str, password_hash: str, db_path: str = DB_PATH) -> None:
    raise NotImplementedError("update_user_password not implemented yet.")


def store_token(token: str, email: str, db_path: str = DB_PATH) -> None:
    raise NotImplementedError("store_token not implemented yet.")


def delete_token(token: str, db_path: str = DB_PATH) -> None:
    raise NotImplementedError("delete_token not implemented yet.")


def get_email_by_token(token: str, db_path: str = DB_PATH) -> Optional[str]:
    raise NotImplementedError("get_email_by_token not implemented yet.")


def insert_message(from_email: str, to_email: str, content: str, db_path: str = DB_PATH) -> None:
    raise NotImplementedError("insert_message not implemented yet.")


def get_messages_for_user(email: str, db_path: str = DB_PATH):
    raise NotImplementedError("get_messages_for_user not implemented yet.")
