"""AuthUserService implements AuthUserAPI."""
from __future__ import annotations

from typing import Any

from twidder.core import models, security
from twidder.core.errors import (
    InvalidCredentialsError,
    InvalidTokenError,
    UserExistsError,
    UserNotFoundError,
    ValidationError,
)
from twidder.core.inbound_ports import AuthUserAPI
from twidder.core.outbound_ports import TokenRepoPort, UserRepoPort

# NOTE: keep in sync with client-side validation rules (Lab 1).
MIN_PASSWORD_LENGTH = 6


class AuthUserService(AuthUserAPI):
    def __init__(
        self,
        user_repo: UserRepoPort,
        token_repo: TokenRepoPort,
    ) -> None:
        self.user_repo = user_repo
        self.token_repo = token_repo

    def sign_in(self, username: str, password: str) -> str:
        if not username or not password:
            raise ValidationError("Missing credentials.")

        user = self.user_repo.get_user_by_email(username)
        if not user:
            raise InvalidCredentialsError()

        if not security.check_password(user.password_hash, password):
            raise InvalidCredentialsError()

        token = security.generate_token()
        self.token_repo.store_token(token, username)
        return token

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
        fields = [email, password, firstname, familyname, gender, city, country]
        if any(field is None or str(field).strip() == "" for field in fields):
            raise ValidationError("Missing required fields.")

        if len(password) < MIN_PASSWORD_LENGTH:
            raise ValidationError("Password too short.")

        if self.user_repo.get_user_by_email(email):
            raise UserExistsError()

        user = models.User(
            email=email,
            password_hash=security.hash_password(password),
            firstname=firstname,
            familyname=familyname,
            gender=gender,
            city=city,
            country=country,
        )
        self.user_repo.create_user(user)

    def sign_out(self, token: str) -> None:
        if not token:
            raise InvalidTokenError()
        if not self.token_repo.get_email_by_token(token):
            raise InvalidTokenError()
        self.token_repo.delete_token(token)

    def change_password(self, token: str, oldpassword: str, newpassword: str) -> None:
        if not token:
            raise InvalidTokenError()
        email = self.token_repo.get_email_by_token(token)
        if not email:
            raise InvalidTokenError()
        if not oldpassword or not newpassword:
            raise ValidationError("Missing password.")
        if len(newpassword) < MIN_PASSWORD_LENGTH:
            raise ValidationError("Password too short.")

        user = self.user_repo.get_user_by_email(email)
        if not user:
            raise UserNotFoundError()
        if not security.check_password(user.password_hash, oldpassword):
            raise InvalidCredentialsError()

        self.user_repo.update_password(email, security.hash_password(newpassword))

    def get_user_data_by_token(self, token: str) -> Any:
        if not token:
            raise InvalidTokenError()
        email = self.token_repo.get_email_by_token(token)
        if not email:
            raise InvalidTokenError()
        user = self.user_repo.get_user_by_email(email)
        if not user:
            raise UserNotFoundError()
        return models.user_public_dict(user)

    def get_user_data_by_email(self, token: str, email: str) -> Any:
        if not token:
            raise InvalidTokenError()
        if not self.token_repo.get_email_by_token(token):
            raise InvalidTokenError()
        if not email:
            raise ValidationError("Missing email.")
        user = self.user_repo.get_user_by_email(email)
        if not user:
            raise UserNotFoundError()
        return models.user_public_dict(user)
