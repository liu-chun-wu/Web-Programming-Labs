"""Domain models and DTO helpers."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Optional


@dataclass
class User:
    # Stores user profile data plus hashed password (never return hash to client).
    email: str
    password_hash: str
    firstname: str
    familyname: str
    gender: str
    city: str
    country: str


@dataclass
class Message:
    # Represents a single wall post between users.
    id: Optional[int]
    from_email: str
    to_email: str
    content: str
    created_at: datetime


def user_public_dict(user: User) -> dict:
    """Return a safe, public representation of a user (no password hash)."""
    return {
        "email": user.email,
        "firstname": user.firstname,
        "familyname": user.familyname,
        "gender": user.gender,
        "city": user.city,
        "country": user.country,
    }


def message_public_dict(message: Message) -> dict:
    """Return a public representation of a message for API responses."""
    return {
        "from": message.from_email,
        "to": message.to_email,
        "message": message.content,
        "created_at": message.created_at.isoformat(),
    }
