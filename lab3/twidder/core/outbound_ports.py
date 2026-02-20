"""Outbound repository port definitions (what the Core needs)."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any, Iterable, List, Optional


class UserRepoPort(ABC):
    @abstractmethod
    def create_user(self, user: Any) -> None:
        raise NotImplementedError

    @abstractmethod
    def get_user_by_email(self, email: str) -> Optional[Any]:
        raise NotImplementedError

    @abstractmethod
    def update_password(self, email: str, password_hash: str) -> None:
        raise NotImplementedError


class TokenRepoPort(ABC):
    @abstractmethod
    def store_token(self, token: str, email: str) -> None:
        raise NotImplementedError

    @abstractmethod
    def delete_token(self, token: str) -> None:
        raise NotImplementedError

    @abstractmethod
    def get_email_by_token(self, token: str) -> Optional[str]:
        raise NotImplementedError


class MessageRepoPort(ABC):
    @abstractmethod
    def insert_message(self, from_email: str, to_email: str, content: str) -> None:
        raise NotImplementedError

    @abstractmethod
    def get_messages_for_user(self, email: str) -> List[Any]:
        raise NotImplementedError
