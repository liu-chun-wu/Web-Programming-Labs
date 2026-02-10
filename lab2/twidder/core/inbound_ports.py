"""Inbound use-case port definitions (interfaces offered by the Core)."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any, List, Optional


class AuthUserAPI(ABC):
    """Auth and user-related use cases the application exposes."""

    @abstractmethod
    def sign_in(self, username: str, password: str) -> str:
        """Return an auth token on success."""
        raise NotImplementedError

    @abstractmethod
    def sign_up(
        self,
        email: str,
        password: str,
        firstname: str,
        familyname: str,
        gender: str,
        city: str,
        country: str,
    ) -> None:
        """Create a new user."""
        raise NotImplementedError

    @abstractmethod
    def sign_out(self, token: str) -> None:
        """Invalidate the given token."""
        raise NotImplementedError

    @abstractmethod
    def change_password(self, token: str, oldpassword: str, newpassword: str) -> None:
        """Change password for the authenticated user."""
        raise NotImplementedError

    @abstractmethod
    def get_user_data_by_token(self, token: str) -> Any:
        """Return profile data for the token owner."""
        raise NotImplementedError

    @abstractmethod
    def get_user_data_by_email(self, token: str, email: str) -> Any:
        """Return profile data for the provided email."""
        raise NotImplementedError


class MessageAPI(ABC):
    """Message-related use cases the application exposes."""

    @abstractmethod
    def post_message(self, token: str, message: str, email: str) -> None:
        """Post a message to the recipient's wall."""
        raise NotImplementedError

    @abstractmethod
    def get_user_messages_by_token(self, token: str) -> List[Any]:
        """Return messages for the token owner."""
        raise NotImplementedError

    @abstractmethod
    def get_user_messages_by_email(self, token: str, email: str) -> List[Any]:
        """Return messages for a specific user."""
        raise NotImplementedError
