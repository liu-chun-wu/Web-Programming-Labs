import unittest
import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(__file__)))
import server
from twidder.core.errors import InvalidTokenError, ValidationError


class _FakeAuthService:

    def __init__(self):
        self.calls = []

    def sign_in(self, username, password):
        self.calls.append(("sign_in", username, password))
        return "token-123"

    def sign_up(self, email, password, firstname, familyname, gender, city,
                country):
        self.calls.append(("sign_up", email, password, firstname, familyname,
                           gender, city, country))
        return None

    def sign_out(self, token):
        self.calls.append(("sign_out", token))
        return None

    def change_password(self, token, oldpassword, newpassword):
        self.calls.append(("change_password", token, oldpassword, newpassword))
        return None

    def get_user_data_by_token(self, token):
        self.calls.append(("get_user_data_by_token", token))
        return {"email": "alice@example.com"}

    def get_user_data_by_email(self, token, email):
        self.calls.append(("get_user_data_by_email", token, email))
        return {"email": email}


class _FakeMessageService:

    def __init__(self):
        self.calls = []

    def post_message(self, token, message, email):
        self.calls.append(("post_message", token, message, email))
        return None

    def get_user_messages_by_token(self, token):
        self.calls.append(("get_user_messages_by_token", token))
        return [{"from": "bob@example.com", "message": "hi"}]

    def get_user_messages_by_email(self, token, email):
        self.calls.append(("get_user_messages_by_email", token, email))
        return [{"from": "bob@example.com", "message": "hi"}]


class RouteTests(unittest.TestCase):

    def setUp(self):
        # Trace which unit test is running for easier debugging.
        print(f"[RouteTests] {self._testMethodName}")
        self.client = server.app.test_client()
        self.orig_auth = server.auth_service
        self.orig_message = server.message_service
        server.auth_service = _FakeAuthService()
        server.message_service = _FakeMessageService()

    def tearDown(self):
        server.auth_service = self.orig_auth
        server.message_service = self.orig_message

    def test_sign_in_returns_token_and_header(self):
        resp = self.client.post("/sign_in",
                                json={
                                    "username": "u",
                                    "password": "p"
                                })
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data["success"])
        self.assertEqual(data["data"], "token-123")
        self.assertEqual(resp.headers.get("Authorization"), "token-123")

    def test_sign_up_success(self):
        resp = self.client.post(
            "/sign_up",
            json={
                "email": "a@b.com",
                "password": "pw",
                "firstname": "A",
                "familyname": "B",
                "gender": "X",
                "city": "C",
                "country": "D",
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data["success"])

    def test_sign_out_uses_authorization_header(self):
        resp = self.client.delete("/sign_out",
                                  headers={"Authorization": "tok"})
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data["success"])

    def test_change_password_uses_authorization_header(self):
        resp = self.client.put(
            "/change_password",
            headers={"Authorization": "tok"},
            json={
                "oldpassword": "old",
                "newpassword": "new"
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data["success"])

    def test_get_user_data_by_token(self):
        resp = self.client.get("/get_user_data_by_token",
                               headers={"Authorization": "tok"})
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data["success"])
        self.assertEqual(data["data"]["email"], "alice@example.com")

    def test_get_user_data_by_email(self):
        resp = self.client.get("/get_user_data_by_email/bob@example.com",
                               headers={"Authorization": "tok"})
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data["success"])
        self.assertEqual(data["data"]["email"], "bob@example.com")

    def test_post_message(self):
        resp = self.client.post(
            "/post_message",
            headers={"Authorization": "tok"},
            json={
                "message": "hi",
                "email": "bob@example.com"
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data["success"])

    def test_get_user_messages_by_token(self):
        resp = self.client.get("/get_user_messages_by_token",
                               headers={"Authorization": "tok"})
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data["success"])
        self.assertIsInstance(data["data"], list)

    def test_get_user_messages_by_email(self):
        resp = self.client.get("/get_user_messages_by_email/bob@example.com",
                               headers={"Authorization": "tok"})
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data["success"])
        self.assertIsInstance(data["data"], list)

    def test_domain_error_maps_to_json(self):

        class _ErrorAuthService(_FakeAuthService):

            def sign_out(self, token):
                raise InvalidTokenError()

        server.auth_service = _ErrorAuthService()
        resp = self.client.delete("/sign_out",
                                  headers={"Authorization": "bad"})
        self.assertEqual(resp.status_code, 400)
        data = resp.get_json()
        self.assertFalse(data["success"])
        self.assertEqual(data["message"], "Invalid token.")

    def test_not_implemented_maps_to_501(self):

        class _NIAuthService(_FakeAuthService):

            def sign_in(self, username, password):
                raise NotImplementedError("not ready")

        server.auth_service = _NIAuthService()
        resp = self.client.post("/sign_in",
                                json={
                                    "username": "u",
                                    "password": "p"
                                })
        self.assertEqual(resp.status_code, 501)
        data = resp.get_json()
        self.assertFalse(data["success"])
        self.assertEqual(data["message"], "not ready")


if __name__ == "__main__":
    unittest.main()
