"""
Low-level database helpers (SQL only). Business logic lives elsewhere.
"""
from __future__ import annotations  # makes the code easier to read

import sqlite3  # for talking with the database
from contextlib import contextmanager
from typing import Any, Iterable, Optional

DB_PATH = "database.db"


@contextmanager
def get_connection(db_path: str = DB_PATH):
    """
    Manage the SQLite database connection using a context manager.
    
    This ensures the connection is properly committed and closed automatically.
    """
    # for having simpler conecctions with the db
    conn = sqlite3.connect(db_path)
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def execute(query: str, params: Iterable[Any] = (), db_path: str = DB_PATH) -> None:
    """
    Execute a single SQL command that modifies the database (INSERT, UPDATE, DELETE).
    """
    # for writting or deleting users .
    with get_connection(db_path) as conn:
        conn.execute(query, tuple(params))


def fetch_one(query: str, params: Iterable[Any] = (), db_path: str = DB_PATH) -> Optional[sqlite3.Row]:
    """
    Execute a SELECT query and return exactly one row.
    """
    # reading the data . for example when we search for a user in the login
    with get_connection(db_path) as conn:
        conn.row_factory = sqlite3.Row
        cur = conn.execute(query, tuple(params))
        return cur.fetchone()


def fetch_all(query: str, params: Iterable[Any] = (), db_path: str = DB_PATH):
    """
    Execute a SELECT query and return all matching rows.
    """
    # reading important amounts of data . great for looking to the info of the wall of someone .
    with get_connection(db_path) as conn:
        conn.row_factory = sqlite3.Row
        cur = conn.execute(query, tuple(params))
        return cur.fetchall()


# SQL-only CRUD helpers (stubs). Implement with explicit SQL .
# Here are all the functions for using the data base


def create_user(user: Any, db_path: str = DB_PATH) -> None:
    """
    Insert a new user record into the users table.
    """
    query = """
    INSERT INTO users (email, password_hash, firstname, familyname, gender, city, country)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    """
    # we send the execute function to write the data
    execute(
        query,
        (
            user.email,
            user.password_hash,
            user.firstname,
            user.familyname,
            user.gender,
            user.city,
            user.country,
        ),
        db_path=db_path,
    )


def find_user_by_email(email: str, db_path: str = DB_PATH) -> Optional[sqlite3.Row]:
    """
    Retrieve a user's complete record by their email address.
    """
    query = "SELECT * FROM users WHERE email = ?"
    return fetch_one(query, (email,), db_path=db_path)  # we only want the mail


def update_user_password(email: str, password_hash: str, db_path: str = DB_PATH) -> None:
    """
    Update the password hash for a specific user.
    """
    query = """
    UPDATE users 
    SET password_hash = ? 
    WHERE email = ? 
    """
    # the Where email is for finding easily the user
    # we complete the change
    execute(query, (password_hash, email), db_path=db_path)


def store_token(token: str, email: str, db_path: str = DB_PATH) -> None:
    """
    Save an active session token associated with a user's email.
    """
    query = "INSERT INTO tokens (token, email) VALUES (?, ?)"
    execute(query, (token, email), db_path=db_path)


def delete_token(token: str, db_path: str = DB_PATH) -> None:
    """
    Remove an active session token from the database.
    """
    # obviously we only delete the token we are interested in
    query = "DELETE FROM tokens WHERE token = ?"
    execute(query, (token,), db_path=db_path)


def get_email_by_token(token: str, db_path: str = DB_PATH) -> Optional[str]:
    """
    Find the email address associated with a specific active session token.
    """
    query = "SELECT email FROM tokens WHERE token = ?"
    result = fetch_one(query, (token,), db_path=db_path)
    return result["email"] if result else None


def insert_message(from_email: str, to_email: str, content: str, db_path: str = DB_PATH) -> None:
    """
    Save a new message posted on a user's wall.
    """
    query = """
    INSERT INTO messages (from_email, to_email, content) 
    VALUES (?, ?, ?)
    """
    execute(query, (from_email, to_email, content), db_path=db_path)


def get_messages_for_user(email: str, db_path: str = DB_PATH):
    """
    Retrieve all messages posted on a specific user's wall, ordered newest first.
    """
    query = "SELECT * FROM messages WHERE to_email = ? ORDER BY id DESC"  # we get the messages in order
    return fetch_all(query, (email,), db_path=db_path)