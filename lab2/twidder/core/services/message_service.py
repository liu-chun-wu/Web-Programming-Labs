"""MessageService implements MessageAPI (business logic stub)."""
from __future__ import annotations

from typing import List, Any

from twidder.core.inbound_ports import MessageAPI
from twidder.core.outbound_ports import MessageRepoPort, TokenRepoPort, UserRepoPort


class MessageService(MessageAPI):
    def __init__(
        self,
        user_repo: UserRepoPort,
        token_repo: TokenRepoPort,
        message_repo: MessageRepoPort,
    ) -> None:
        self.user_repo = user_repo
        self.token_repo = token_repo
        self.message_repo = message_repo

    def post_message(self, token: str, message: str, email: str) -> None:
        raise NotImplementedError("post_message not implemented yet.")

    def get_user_messages_by_token(self, token: str) -> List[Any]:
        raise NotImplementedError("get_user_messages_by_token not implemented yet.")

    def get_user_messages_by_email(self, token: str, email: str) -> List[Any]:
        raise NotImplementedError("get_user_messages_by_email not implemented yet.")
