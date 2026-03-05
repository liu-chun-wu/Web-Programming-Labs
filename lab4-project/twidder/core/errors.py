"""Domain-specific errors and helpers."""
from __future__ import annotations

from typing import Dict, Tuple, Type


class DomainError(Exception):
    """Base class for domain-level errors."""


class InvalidCredentialsError(DomainError):
    pass


class UserExistsError(DomainError):
    pass


class UserNotFoundError(DomainError):
    pass


class InvalidTokenError(DomainError):
    pass


class ValidationError(DomainError):
    pass


class ForbiddenError(DomainError):
    pass


class MessageNotFoundError(DomainError):
    pass


ERROR_MESSAGES: Dict[Type[DomainError], str] = {
    InvalidCredentialsError: "Invalid username or password.",
    UserExistsError: "User already exists.",
    UserNotFoundError: "User not found.",
    InvalidTokenError: "Invalid token.",
    ValidationError: "Validation failed.",
    ForbiddenError: "Operation not permitted.",
    MessageNotFoundError: "Message not found.",
}


def error_message(exc: DomainError) -> str:
    """Map a domain error to a human-readable message."""
    if str(exc):
        return str(exc)
    return ERROR_MESSAGES.get(type(exc), "An error occurred.")
