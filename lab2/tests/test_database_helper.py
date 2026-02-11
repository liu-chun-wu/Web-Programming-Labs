import unittest
import os
import sys
import sqlite3

sys.path.append(os.path.dirname(os.path.dirname(__file__)))
import database_helper
# We define a separate database name for testing
TEST_DB_PATH = "database.db"


# 1. THE MOCK OBJECT
# Since your create_user function expects an object with .email, .firstname, etc.
# we create this fake class to simulate a user coming from the server.
class MockUser:

    def __init__(self, email, password, first, family, gender, city, country):
        self.email = email
        self.password_hash = password
        self.firstname = first
        self.familyname = family
        self.gender = gender
        self.city = city
        self.country = country


class TestDatabaseHelper(unittest.TestCase):

    # 2. SETUP (Runs BEFORE every single test)
    def setUp(self):
        # Ensure we start with a clean slate
        if os.path.exists(TEST_DB_PATH):
            os.remove(TEST_DB_PATH)

        # Create the tables in the TEST database (mimicking your schema.sql)
        with sqlite3.connect(TEST_DB_PATH) as conn:
            conn.execute("""
                CREATE TABLE users (
                    email TEXT PRIMARY KEY, 
                    password_hash TEXT, 
                    firstname TEXT, 
                    familyname TEXT, 
                    gender TEXT, 
                    city TEXT, 
                    country TEXT
                )
            """)
            conn.execute(
                "CREATE TABLE tokens (token TEXT PRIMARY KEY, email TEXT)")
            conn.execute(
                "CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, from_email TEXT, to_email TEXT, content TEXT)"
            )

    # 3. TEARDOWN (Runs AFTER every single test)
    def tearDown(self):
        # We delete the test database file so we don't leave trash behind
        if os.path.exists(TEST_DB_PATH):
            os.remove(TEST_DB_PATH)

    # --- TEST CASES ---

    def test_create_and_find_user(self):
        print("\nTesting: Create and Find User...")

        # A. Prepare data
        user_data = MockUser("juan@liu.se", "secret123", "Juan", "Acevedo",
                             "Male", "Linkoping", "Sweden")

        # B. Action: Create the user using your helper
        database_helper.create_user(user_data, db_path=TEST_DB_PATH)

        # C. Assert: Try to find it and check if data matches
        found_user = database_helper.find_user_by_email("juan@liu.se",
                                                        db_path=TEST_DB_PATH)

        self.assertIsNotNone(found_user, "User should be found in DB")
        if found_user is None:  # appease static type checkers
            self.fail("User should be found in DB")
        self.assertEqual(found_user['firstname'], "Juan",
                         "First name should match")
        self.assertEqual(found_user['city'], "Linkoping", "City should match")

    def test_update_password(self):
        print("Testing: Update Password...")

        # A. Create a user
        user = MockUser("test@liu.se", "old_password", "Test", "User", "M",
                        "City", "C")
        database_helper.create_user(user, db_path=TEST_DB_PATH)

        # B. Action: Update the password
        database_helper.update_user_password("test@liu.se",
                                             "NEW_SECURE_PASS",
                                             db_path=TEST_DB_PATH)

        # C. Assert: Check if the database has the NEW password
        updated_user = database_helper.find_user_by_email("test@liu.se",
                                                          db_path=TEST_DB_PATH)
        self.assertIsNotNone(updated_user, "User should be found in DB")
        if updated_user is None:  # appease static type checkers
            self.fail("User should be found in DB")
        self.assertEqual(updated_user['password_hash'], "NEW_SECURE_PASS",
                         "Password should be updated")

    def test_token_lifecycle(self):
        print("Testing: Token Lifecycle (Login/Logout)...")
        email = "juan@liu.se"
        token = "abc-123-xyz"

        # 1. Login (Store Token)
        database_helper.store_token(token, email, db_path=TEST_DB_PATH)

        # 2. Verify owner (Get Email by Token)
        retrieved_email = database_helper.get_email_by_token(
            token, db_path=TEST_DB_PATH)
        self.assertEqual(retrieved_email, email, "Token should belong to Juan")

        # 3. Logout (Delete Token)
        database_helper.delete_token(token, db_path=TEST_DB_PATH)

        # 4. Verify deletion
        check_again = database_helper.get_email_by_token(token,
                                                         db_path=TEST_DB_PATH)
        self.assertIsNone(check_again, "Token should be gone after delete")

    def test_messages(self):
        print("Testing: Messages (Post and Read)...")
        sender = "me@liu.se"
        receiver = "you@liu.se"
        msg_content = "Hello from the test!"

        # A. Post a message
        database_helper.insert_message(sender,
                                       receiver,
                                       msg_content,
                                       db_path=TEST_DB_PATH)

        # B. Read the wall
        messages = database_helper.get_messages_for_user(receiver,
                                                         db_path=TEST_DB_PATH)

        # C. Assert
        self.assertTrue(
            len(messages) > 0, "There should be at least one message")
        self.assertEqual(messages[0]['content'], msg_content,
                         "Message content should match")
        self.assertEqual(messages[0]['from_email'], sender,
                         "Sender should match")


if __name__ == '__main__':
    unittest.main()
