import unittest

from twidder.core.errors import InvalidTokenError, UserNotFoundError, ValidationError
from twidder.core.outbound_ports import MessageRepoPort, TokenRepoPort, UserRepoPort
from twidder.core.services.message_service import MessageService


class _FakeUserRepo(UserRepoPort):
    def __init__(self, users=None):
        self._users = set(users or [])

    def get_user_by_email(self, email):
        if email in self._users:
            return {"email": email}
        return None

    def create_user(self, user):
        raise NotImplementedError

    def update_password(self, email, password_hash):
        raise NotImplementedError


class _FakeTokenRepo(TokenRepoPort):
    def __init__(self, token_map=None):
        self._token_map = dict(token_map or {})

    def get_email_by_token(self, token):
        return self._token_map.get(token)

    def store_token(self, token, email):
        raise NotImplementedError

    def delete_token(self, token):
        raise NotImplementedError


class _FakeMessageRepo(MessageRepoPort):
    def __init__(self):
        self.inserted = []
        self.messages = {}

    def insert_message(self, from_email, to_email, content):
        self.inserted.append((from_email, to_email, content))
        self.messages.setdefault(to_email, []).append(content)

    def get_messages_for_user(self, email):
        return self.messages.get(email, [])


class MessageServiceTests(unittest.TestCase):
    def setUp(self):
        # Trace which unit test is running for easier debugging.
        print(f"[MessageServiceTests] {self._testMethodName}")
        self.user_repo = _FakeUserRepo(users=["alice@example.com", "bob@example.com"])
        self.token_repo = _FakeTokenRepo(token_map={"token-alice": "alice@example.com"})
        self.message_repo = _FakeMessageRepo()
        self.service = MessageService(
            user_repo=self.user_repo,
            token_repo=self.token_repo,
            message_repo=self.message_repo,
        )

    def test_post_message_invalid_token(self):
        with self.assertRaises(InvalidTokenError):
            self.service.post_message("bad-token", "hello", "bob@example.com")

    def test_post_message_empty_message(self):
        with self.assertRaises(ValidationError):
            self.service.post_message("token-alice", "", "bob@example.com")

    def test_post_message_user_not_found(self):
        with self.assertRaises(UserNotFoundError):
            self.service.post_message("token-alice", "hello", "ghost@example.com")

    def test_post_message_success(self):
        self.service.post_message("token-alice", "hello", "bob@example.com")
        self.assertEqual(self.message_repo.inserted, [("alice@example.com", "bob@example.com", "hello")])

    def test_get_user_messages_by_token_invalid(self):
        with self.assertRaises(InvalidTokenError):
            self.service.get_user_messages_by_token("bad-token")

    def test_get_user_messages_by_token_success(self):
        self.message_repo.messages["alice@example.com"] = ["m1", "m2"]
        msgs = self.service.get_user_messages_by_token("token-alice")
        self.assertEqual(msgs, ["m1", "m2"])

    def test_get_user_messages_by_email_invalid_token(self):
        with self.assertRaises(InvalidTokenError):
            self.service.get_user_messages_by_email("bad-token", "bob@example.com")

    def test_get_user_messages_by_email_user_not_found(self):
        with self.assertRaises(UserNotFoundError):
            self.service.get_user_messages_by_email("token-alice", "ghost@example.com")

    def test_get_user_messages_by_email_success(self):
        self.message_repo.messages["bob@example.com"] = ["m1"]
        msgs = self.service.get_user_messages_by_email("token-alice", "bob@example.com")
        self.assertEqual(msgs, ["m1"])


if __name__ == "__main__":
    unittest.main()
