"""Domain models and DTO helpers."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Optional


@dataclass
class User:
    email: str
    password_hash: str
    firstname: str
    familyname: str
    gender: str
    city: str
    country: str


@dataclass
class Message:
    id: Optional[int]
    from_email: str
    to_email: str
    content: str
    created_at: datetime


def user_public_dict(user: User) -> dict:
    """Return a safe, public representation of a user."""
    return {
        "email": user.email,
        "firstname": user.firstname,
        "familyname": user.familyname,
        "gender": user.gender,
        "city": user.city,
        "country": user.country,
    }


def message_public_dict(message: Message) -> dict:
    """Return a public representation of a message."""
    return {
        "from": message.from_email,
        "message": message.content,
    }
