"""Security helpers (stubbed)."""
from __future__ import annotations

import secrets
from typing import Tuple


def hash_password(password: str) -> str:
    """Return a password hash. Placeholder implementation."""
    # TODO: replace with a real password hashing (e.g., bcrypt or werkzeug.security)
    return f"hashed:{password}"


def verify_password(password: str, password_hash: str) -> bool:
    """Verify password against stored hash."""
    # TODO: replace with secure verification
    return password_hash == f"hashed:{password}"


def generate_token() -> str:
    """Generate a new opaque token."""
    # TODO: consider expiry/time-based tokens if needed
    return secrets.token_urlsafe(24)


def validate_token(token: str) -> bool:
    """Basic token shape validation."""
    # TODO: expand validation rules
    return bool(token)
