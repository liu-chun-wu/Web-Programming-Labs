import unittest

from twidder.core import security


class SecurityTests(unittest.TestCase):
    def setUp(self):
        # Trace which unit test is running for easier debugging.
        print(f"[SecurityTests] {self._testMethodName}")

    def test_hash_and_check_password(self):
        password = "s3cr3t!"
        pwhash = security.hash_password(password)
        self.assertNotEqual(pwhash, password)
        self.assertTrue(security.check_password(pwhash, password))
        self.assertFalse(security.check_password(pwhash, "wrong"))

    def test_generate_token(self):
        token = security.generate_token()
        self.assertIsInstance(token, str)
        self.assertNotEqual(token, "")
        self.assertEqual(len(token), 64)


if __name__ == "__main__":
    unittest.main()
