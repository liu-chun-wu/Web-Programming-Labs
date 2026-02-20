"""SQLite adapter implementing outbound ports (stubbed)."""
from __future__ import annotations

from typing import Any, List, Optional

from twidder.core import models
from twidder.core.outbound_ports import MessageRepoPort, TokenRepoPort, UserRepoPort
import database_helper as dbh


class SQLiteRepo(UserRepoPort, TokenRepoPort, MessageRepoPort):

    def __init__(self, db_path: str) -> None:
        self.db_path = db_path

    @staticmethod
    def _row_to_user(row) -> models.User:
        #  It transfers a database row (sqlite3.Row) into a Python object (User or Message).
        return models.User(
            email=row["email"],
            password_hash=row["password_hash"],
            firstname=row["firstname"],
            familyname=row["familyname"],
            gender=row["gender"],
            city=row["city"],
            country=row["country"],
        )

    @staticmethod
    def _row_to_message(row) -> models.Message:
        #  It transfers a database row (sqlite3.Row) into a Python object (User or Message).
        return models.Message(
            id=row["id"],
            from_email=row["from_email"],
            to_email=row["to_email"],
            content=row["content"],
            created_at=row["created_at"],
        )

    # UserRepoPort
    def create_user(self, user: Any) -> None:
        dbh.create_user(user, db_path=self.db_path)

    def get_user_by_email(self, email: str) -> Optional[Any]:
        row = dbh.find_user_by_email(email, db_path=self.db_path)
        return self._row_to_user(row) if row else None

    def update_password(self, email: str, password_hash: str) -> None:
        dbh.update_user_password(email, password_hash, db_path=self.db_path)

    # TokenRepoPort
    def store_token(self, token: str, email: str) -> None:
        dbh.store_token(token, email, db_path=self.db_path)

    def delete_token(self, token: str) -> None:
        dbh.delete_token(token, db_path=self.db_path)

    def get_email_by_token(self, token: str) -> Optional[str]:
        return dbh.get_email_by_token(token, db_path=self.db_path)

    # MessageRepoPort
    def insert_message(self, from_email: str, to_email: str,
                       content: str) -> None:
        dbh.insert_message(from_email, to_email, content, db_path=self.db_path)

    def get_messages_for_user(self, email: str) -> List[Any]:
        rows = dbh.get_messages_for_user(email, db_path=self.db_path)
        return [self._row_to_message(row) for row in rows]
