import unittest
from typing import Optional

from twidder.core import models, security
from twidder.core.errors import (
    InvalidCredentialsError,
    InvalidTokenError,
    UserExistsError,
    UserNotFoundError,
    ValidationError,
)
from twidder.core.outbound_ports import TokenRepoPort, UserRepoPort
from twidder.core.services.auth_user_service import AuthUserService, MIN_PASSWORD_LENGTH


class _FakeUserRepo(UserRepoPort):

    def __init__(self, users=None):
        self._users = {user.email: user for user in (users or [])}
        self.updated_passwords = []

    def create_user(self, user):
        self._users[user.email] = user

    def get_user_by_email(self, email) -> Optional[models.User]:
        return self._users.get(email)

    def update_password(self, email, password_hash):
        user = self._users.get(email)
        if not user:
            return
        user.password_hash = password_hash
        self.updated_passwords.append((email, password_hash))


class _FakeTokenRepo(TokenRepoPort):

    def __init__(self, token_map=None):
        self._token_map = dict(token_map or {})
        self.stored = []
        self.deleted = []

    def store_token(self, token, email):
        self._token_map[token] = email
        self.stored.append((token, email))

    def delete_token(self, token):
        self._token_map.pop(token, None)
        self.deleted.append(token)

    def get_email_by_token(self, token):
        return self._token_map.get(token)


class AuthUserServiceTests(unittest.TestCase):

    def setUp(self):
        # Trace which unit test is running for easier debugging.
        print(f"[AuthUserServiceTests] {self._testMethodName}")
        self.user = models.User(
            email="alice@example.com",
            password_hash=security.hash_password("password123"),
            firstname="Alice",
            familyname="Ng",
            gender="female",
            city="Linkoping",
            country="Sweden",
        )
        self.user_repo = _FakeUserRepo(users=[self.user])
        self.token_repo = _FakeTokenRepo(
            token_map={"token-alice": self.user.email})
        self.service = AuthUserService(user_repo=self.user_repo,
                                       token_repo=self.token_repo)

    def test_sign_in_success(self):
        token = self.service.sign_in("alice@example.com", "password123")
        self.assertIsInstance(token, str)
        self.assertIn((token, "alice@example.com"), self.token_repo.stored)

    def test_sign_in_invalid_credentials(self):
        with self.assertRaises(InvalidCredentialsError):
            self.service.sign_in("alice@example.com", "wrong")

    def test_sign_in_missing_credentials(self):
        with self.assertRaises(ValidationError):
            self.service.sign_in("", "password123")

    def test_sign_up_success(self):
        self.service.sign_up(
            "bob@example.com",
            "secret123",
            "Bob",
            "Li",
            "male",
            "Linkoping",
            "Sweden",
        )
        self.assertIsNotNone(
            self.user_repo.get_user_by_email("bob@example.com"))

    def test_sign_up_user_exists(self):
        with self.assertRaises(UserExistsError):
            self.service.sign_up(
                "alice@example.com",
                "password123",
                "Alice",
                "Ng",
                "female",
                "Linkoping",
                "Sweden",
            )

    def test_sign_up_invalid_fields(self):
        with self.assertRaises(ValidationError):
            self.service.sign_up(
                "bob@example.com",
                "short",
                "Bob",
                "Li",
                "male",
                "Linkoping",
                "Sweden",
            )

    def test_sign_out_invalid_token(self):
        with self.assertRaises(InvalidTokenError):
            self.service.sign_out("bad-token")

    def test_sign_out_success(self):
        self.service.sign_out("token-alice")
        self.assertIn("token-alice", self.token_repo.deleted)

    def test_change_password_invalid_token(self):
        with self.assertRaises(InvalidTokenError):
            self.service.change_password("bad-token", "password123",
                                         "newpassword")

    def test_change_password_invalid_old_password(self):
        with self.assertRaises(InvalidCredentialsError):
            self.service.change_password("token-alice", "wrong", "newpassword")

    def test_change_password_invalid_new_password(self):
        with self.assertRaises(ValidationError):
            self.service.change_password("token-alice", "password123", "short")

    def test_change_password_success(self):
        new_password = "newpassword"
        self.service.change_password("token-alice", "password123",
                                     new_password)
        updated_user = self.user_repo.get_user_by_email("alice@example.com")
        self.assertIsNotNone(updated_user)
        self.assertTrue(
            security.check_password(updated_user.password_hash, new_password)  # type: ignore[union-attr]
        )

    def test_get_user_data_by_token_invalid(self):
        with self.assertRaises(InvalidTokenError):
            self.service.get_user_data_by_token("bad-token")

    def test_get_user_data_by_token_success(self):
        data = self.service.get_user_data_by_token("token-alice")
        self.assertEqual(data["email"], "alice@example.com")
        self.assertNotIn("password_hash", data)

    def test_get_user_data_by_email_invalid_token(self):
        with self.assertRaises(InvalidTokenError):
            self.service.get_user_data_by_email("bad-token",
                                                "alice@example.com")

    def test_get_user_data_by_email_missing_email(self):
        with self.assertRaises(ValidationError):
            self.service.get_user_data_by_email("token-alice", "")

    def test_get_user_data_by_email_user_not_found(self):
        with self.assertRaises(UserNotFoundError):
            self.service.get_user_data_by_email("token-alice",
                                                "ghost@example.com")

    def test_get_user_data_by_email_success(self):
        data = self.service.get_user_data_by_email("token-alice",
                                                   "alice@example.com")
        self.assertEqual(data["email"], "alice@example.com")


if __name__ == "__main__":
    unittest.main()
