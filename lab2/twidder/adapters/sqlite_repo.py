"""SQLite adapter implementing outbound ports (stubbed)."""
from __future__ import annotations

from typing import Any, List, Optional

from twidder.core import models
from twidder.core.outbound_ports import MessageRepoPort, TokenRepoPort, UserRepoPort
import database_helper as dbh


class SQLiteRepo(UserRepoPort, TokenRepoPort, MessageRepoPort):
    def __init__(self, db_path: str) -> None:
        self.db_path = db_path

    # UserRepoPort
    def create_user(self, user: Any) -> None:
        raise NotImplementedError("create_user not implemented yet.")

    def get_user_by_email(self, email: str) -> Optional[Any]:
        raise NotImplementedError("get_user_by_email not implemented yet.")

    # TokenRepoPort
    def store_token(self, token: str, email: str) -> None:
        raise NotImplementedError("store_token not implemented yet.")

    def delete_token(self, token: str) -> None:
        raise NotImplementedError("delete_token not implemented yet.")

    def get_email_by_token(self, token: str) -> Optional[str]:
        raise NotImplementedError("get_email_by_token not implemented yet.")

    # MessageRepoPort
    def insert_message(self, from_email: str, to_email: str, content: str) -> None:
        raise NotImplementedError("insert_message not implemented yet.")

    def get_messages_for_user(self, email: str) -> List[Any]:
        raise NotImplementedError("get_messages_for_user not implemented yet.")
