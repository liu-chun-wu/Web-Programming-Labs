"""AuthUserService implements AuthUserAPI (business logic stub)."""
from __future__ import annotations

from typing import Any

from twidder.core.inbound_ports import AuthUserAPI
from twidder.core.outbound_ports import MessageRepoPort, TokenRepoPort, UserRepoPort


class AuthUserService(AuthUserAPI):
    def __init__(
        self,
        user_repo: UserRepoPort,
        token_repo: TokenRepoPort,
    ) -> None:
        self.user_repo = user_repo
        self.token_repo = token_repo

    def sign_in(self, username: str, password: str) -> str:
        raise NotImplementedError("sign_in not implemented yet.")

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
        raise NotImplementedError("sign_up not implemented yet.")

    def sign_out(self, token: str) -> None:
        raise NotImplementedError("sign_out not implemented yet.")

    def change_password(self, token: str, oldpassword: str, newpassword: str) -> None:
        raise NotImplementedError("change_password not implemented yet.")

    def get_user_data_by_token(self, token: str) -> Any:
        raise NotImplementedError("get_user_data_by_token not implemented yet.")

    def get_user_data_by_email(self, token: str, email: str) -> Any:
        raise NotImplementedError("get_user_data_by_email not implemented yet.")
