"""
AuthUserService implements AuthUserAPI.
This python file works as security guard that filters the passwords and validates them.
"""
from __future__ import annotations

import re
from typing import Any

# We also use the hashing functions from security and the specific error messages .
from twidder.core import models, security
from twidder.core.errors import (
    InvalidCredentialsError,
    InvalidTokenError,
    UserExistsError,
    UserNotFoundError,
    ValidationError,
)
from twidder.core.inbound_ports import AuthUserAPI  # Entry
from twidder.core.outbound_ports import TokenRepoPort, UserRepoPort  # Exit

# same client-side validation rules as lab1 .
MIN_PASSWORD_LENGTH = 6

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# These 2 functions are for having a first check of the passwords


def _is_missing(value: Any) -> bool:
    """
    Check if a given value is None, empty, or consists only of whitespace.
    """
    if value is None:
        return True
    text = str(value).strip()  # for checking if there are only spaces
    if text == "":
        return True
    return text.lower() in {"none", "null"}


def _is_valid_email(email: str) -> bool:
    """
    Validate the format of an email address using a regular expression.
    """
    return bool(EMAIL_REGEX.match(email))


# Class for defining the rules for sign up and passwords services .
# We constanly use the 'get_xxxx_by_token' functions defined on sqilte_repo and the generations of tokens from security.py
class AuthUserService(AuthUserAPI):
    """
    Service class handling business logic for user authentication and registration.
    """

    def __init__(
        self,
        user_repo: UserRepoPort,
        token_repo: TokenRepoPort,
    ) -> None:
        """
        Initialize the service with necessary repository adapters.
        """
        self.user_repo = user_repo
        self.token_repo = token_repo

    def sign_in(self, username: str, password: str) -> str:
        """
        Authenticate a user, generate a session token, and return it.
        """
        if _is_missing(username) or _is_missing(password):
            raise ValidationError("Missing credentials.")

        user = self.user_repo.get_user_by_email(username)
        if not user:
            raise InvalidCredentialsError("Invalid username or password.")

        if not security.check_password(user.password_hash, password):
            raise InvalidCredentialsError("Invalid username or password.")

        token = security.generate_token()
        self.token_repo.store_token(token, username)
        return token  # (This will go back server.py)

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
        """
        Register a new user after validating all provided fields and business rules.
        """
        fields = [
            email, password, firstname, familyname, gender, city, country
        ]
        if any(_is_missing(field) for field in fields):
            raise ValidationError("Missing required fields.")

        if len(password) < MIN_PASSWORD_LENGTH:
            raise ValidationError("Password too short.")
        if not _is_valid_email(str(email)):
            raise ValidationError("Invalid email.")

        if self.user_repo.get_user_by_email(email):
            raise UserExistsError("User already exists.")

        user = models.User(
            email=email,
            password_hash=security.hash_password(password),
            firstname=firstname,
            familyname=familyname,
            gender=gender,
            city=city,
            country=country,
        )
        self.user_repo.create_user(
            user)  # (New user created thanks to the sqilte_repo function)

    def sign_out(self, token: str) -> None:
        """
        Invalidate a user's session token to securely log them out.
        """
        if _is_missing(token):
            raise ValidationError("Invalid token.")
        if not self.token_repo.get_email_by_token(token):
            raise InvalidTokenError("Invalid token.")
        self.token_repo.delete_token(token)

    def change_password(self, token: str, oldpassword: str,
                        newpassword: str) -> None:
        """
        Update an authenticated user's password after verifying their old password.
    	"""
        if _is_missing(token):
            raise InvalidTokenError("Invalid token.")
        email = self.token_repo.get_email_by_token(token)
        if not email:
            raise InvalidTokenError("Invalid token.")
        if _is_missing(oldpassword) or _is_missing(newpassword):
            raise ValidationError("Missing password.")
        if len(newpassword) < MIN_PASSWORD_LENGTH:
            raise ValidationError("Password too short.")
        if oldpassword == newpassword:
            raise ValidationError(
                "The new password must be different from the old one.")

        user = self.user_repo.get_user_by_email(email)
        if not user:
            raise UserNotFoundError("User not found.")
        if not security.check_password(user.password_hash, oldpassword):
            raise InvalidCredentialsError("Invalid username or password.")

        self.user_repo.update_password(email,
                                       security.hash_password(newpassword))

    # For user own profile tab
    def get_user_data_by_token(self, token: str) -> Any:
        """
        Retrieve public profile data for the currently authenticated user.
        """
        if _is_missing(token):
            raise InvalidTokenError("Invalid token.")
        email = self.token_repo.get_email_by_token(token)
        if not email:
            raise InvalidTokenError("Invalid token.")
        user = self.user_repo.get_user_by_email(email)
        if not user:
            raise UserNotFoundError("User not found.")
        return models.user_public_dict(user)

    def get_user_data_by_email(self, token: str, email: str) -> Any:
        """
        Retrieve public profile data for a specific email address.
        """
        if _is_missing(token):
            raise InvalidTokenError("Invalid token.")
        if not self.token_repo.get_email_by_token(token):
            raise InvalidTokenError("Invalid token.")
        if _is_missing(email):
            raise ValidationError("Missing email.")
        user = self.user_repo.get_user_by_email(email)
        if not user:
            raise UserNotFoundError("User not found.")
        return models.user_public_dict(user)
