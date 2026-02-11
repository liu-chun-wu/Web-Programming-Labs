"""
Low-level database helpers (SQL only). Business logic lives elsewhere.
"""
from __future__ import annotations #makes the code easier to read

import sqlite3 #for talking with the database 
from contextlib import contextmanager
from typing import Any, Iterable, Optional

DB_PATH = "database.db"

#for having simpler conecctions with the db 
@contextmanager
def get_connection(db_path: str = DB_PATH):
    conn = sqlite3.connect(db_path)
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()

#for writting or deleting users .
def execute(query: str, params: Iterable[Any] = (), db_path: str = DB_PATH) -> None:
   
    with get_connection(db_path) as conn:
        conn.execute(query, tuple(params))

# reading the data . for example when we search for a user in the login
def fetch_one(query: str, params: Iterable[Any] = (), db_path: str = DB_PATH) -> Optional[sqlite3.Row]:
  
    with get_connection(db_path) as conn:
        conn.row_factory = sqlite3.Row
        cur = conn.execute(query, tuple(params))
        return cur.fetchone()


#reading important amounts of data . great for looking to the info of the wall of someone . 
def fetch_all(query: str, params: Iterable[Any] = (), db_path: str = DB_PATH):
    """Fetch multiple rows."""
    with get_connection(db_path) as conn:
        conn.row_factory = sqlite3.Row
        cur = conn.execute(query, tuple(params))
        return cur.fetchall()


# SQL-only CRUD helpers (stubs). Implement with explicit SQL .
#Here are all the functions for using the data base 


def create_user(user: Any, db_path: str = DB_PATH) -> None:
    query = f"""
    INSERT INTO users (email, password_hash, firstname, familyname, gender, city, country)
    VALUES (
        '{user.email}', 
        '{user.password_hash}', 
        '{user.firstname}', 
        '{user.familyname}', 
        '{user.gender}', 
        '{user.city}', 
        '{user.country}'
    )
    """
    
    # we send the execute function to write the data 
    execute(query, db_path=db_path)

def find_user_by_email(email: str, db_path: str = DB_PATH) -> Optional[sqlite3.Row]:
    query = f"SELECT * FROM users WHERE email = '{email}'"
    return fetch_one(query, db_path=db_path) #we only want the mail 


def update_user_password(email: str, password_hash: str, db_path: str = DB_PATH) -> None:
    query = f"""
    UPDATE users 
    SET password_hash = '{password_hash}' 
    WHERE email = '{email}' 
    """
    #the Where email is for finding easily the user 
    # we complete the change 
    execute(query, db_path=db_path)


def store_token(token: str, email: str, db_path: str = DB_PATH) -> None:
    query = f"INSERT INTO tokens (token, email) VALUES ('{token}', '{email}')"
    execute(query, db_path=db_path)


def delete_token(token: str, db_path: str = DB_PATH) -> None:
    query = f"DELETE FROM tokens WHERE token = '{token}'" #obviously we only delete the token we are interested in 
    
    execute(query, db_path=db_path)


def get_email_by_token(token: str, db_path: str = DB_PATH) -> Optional[str]:
    query = f"SELECT email FROM tokens WHERE token = '{token}'"
    result = fetch_one(query, db_path=db_path)
    return result["email"] if result else None


def insert_message(from_email: str, to_email: str, content: str, db_path: str = DB_PATH) -> None:
    query = f"""
    INSERT INTO messages (from_email, to_email, content) 
    VALUES ('{from_email}', '{to_email}', '{content}')
    """
    execute(query, db_path=db_path)


def get_messages_for_user(email: str, db_path: str = DB_PATH):
    query = f"SELECT * FROM messages WHERE to_email = '{email}' ORDER BY id DESC" #we get the messages in order 
    return fetch_all(query, db_path=db_path)