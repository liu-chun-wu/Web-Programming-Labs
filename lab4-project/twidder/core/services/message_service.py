"""
This python file works as a security guard that filters the messages that want to be posted. 
It does not save anything on the SQL but checks if the message itself achieves the basic requirements.
"""
# Import
from __future__ import annotations  # for reading the whole code first

from typing import Any, List  # preventing errors 

from twidder.core.errors import InvalidTokenError, UserNotFoundError, ValidationError  # for the validations
from twidder.core.inbound_ports import MessageAPI  # we connect the file with the MessageApi class
from twidder.core.outbound_ports import MessageRepoPort, TokenRepoPort, UserRepoPort  # for getting the data 


def _is_missing(value: Any) -> bool:
    """Check if a given value is None, empty, or consists only of whitespace."""
    if value is None:
        return True
    text = str(value).strip()
    if text == "":
        return True
    return text.lower() in {"none", "null"}


class MessageService(MessageAPI):
    """
    Service class handling business logic and validation for posting and retrieving messages.
    """

    def __init__(
        self,
        user_repo: UserRepoPort,  # For checking users 
        token_repo: TokenRepoPort,  # For checking tokens 
        message_repo: MessageRepoPort,  # For saving messages
    ) -> None:
        """Initialize the message service with the necessary repositories."""
        self.user_repo = user_repo
        self.token_repo = token_repo
        self.message_repo = message_repo

    def post_message(self, token: str, message: str, email: str) -> None:
        """
        Validate and post a new message to a user's wall.
        """
        # This is the part when the guard checks for the token ,
        # destiny of the message and who is sending it 
        if _is_missing(token):
            raise InvalidTokenError("Invalid token.")
        
        sender_email = self.token_repo.get_email_by_token(token)  # ask for the owner of the token
        if not sender_email:
            raise InvalidTokenError("Invalid token.")
            
        if _is_missing(message):
            raise ValidationError("Message cannot be empty.")  # no empty messages allow
            
        if _is_missing(email):
            raise ValidationError("Missing email.")
            
        if not self.user_repo.get_user_by_email(email):  # no ghost users 
            raise UserNotFoundError("User not found.")
            
        self.message_repo.insert_message(sender_email, email, message)  # everything correct -> we deliver the message

    def get_user_messages_by_token(self, token: str) -> List[Any]:
        """
        Retrieve all messages for the currently authenticated user.
        """
        # This is the part when the user wants to check his own messages 
        if _is_missing(token):
            raise InvalidTokenError("Invalid token.")
            
        email = self.token_repo.get_email_by_token(token)
        if not email:  # No token no entry
            raise InvalidTokenError("Invalid token.")
            
        return self.message_repo.get_messages_for_user(email)

    def get_user_messages_by_email(self, token: str, email: str) -> List[Any]:
        """
        Retrieve all messages for a specific user, given a valid authentication token.
        """
        # This is the part when we get sure that user A can see the wall from user B 

        if _is_missing(token):
            raise InvalidTokenError("Invalid token.")
            
        if not self.token_repo.get_email_by_token(token):  # Verify the token
            raise InvalidTokenError("Invalid token.")

        if _is_missing(email):
            raise ValidationError("Missing email.")
            
        if not self.user_repo.get_user_by_email(email):  # Verify that User B is real
            raise UserNotFoundError("User not found.")
            
        return self.message_repo.get_messages_for_user(email)  # Search User B messages