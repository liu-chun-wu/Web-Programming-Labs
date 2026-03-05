"""Flask inbound adapter and composition root."""
from __future__ import annotations

import json
from typing import Any, Tuple

from flask import Flask, jsonify, request
from flask_sock import Sock


# We use all the functions defined on the core.
from twidder.adapters.sqlite_repo import SQLiteRepo
from twidder.core.errors import DomainError, error_message
from twidder.core.services.auth_user_service import AuthUserService
from twidder.core.services.message_service import MessageService

# This dictionary helps maintain only one session per user on the server.
active_sockets = {}

# Create the connection with Flask
app = Flask(__name__)
sock = Sock(app)

# Composition root: This is where everything connects.
# If we want to change the database, we only need to change this part.
repo = SQLiteRepo(db_path="database.db")
auth_service = AuthUserService(user_repo=repo, token_repo=repo)
message_service = MessageService(
    user_repo=repo,
    token_repo=repo,
    message_repo=repo
)


def json_response(
    message: str,
    data: Any = None,
    status: int = 200,
    headers: dict[str, str] | None = None,
) -> tuple[Any, int]:
    """Format JSON response with HTTP status codes for project."""
    response = jsonify({"message": message, "data": data})
    if headers:
        response.headers.update(headers)
    return response, status

def handle_use_case_call(func, *args, header_builder=None, **kwargs) -> tuple:
    """Execute core logic and map outcomes to a comprehensive set of HTTP status codes."""
    try:
        result = func(*args, **kwargs)
        headers = header_builder(result) if header_builder else None

        # 201 Created: Exclusive for resource creation
        if func.__name__ in ("sign_up", "post_message"):
            return json_response("created", data=result, status=201, headers=headers)
        
        # 200 OK: Standard success for reads and updates
        return json_response("ok", data=result, status=200, headers=headers)

    except NotImplementedError:
        # 501 Not Implemented: Route exists but core function does not
        return json_response("not_implemented", status=501)

    except DomainError as exc:
        msg = str(exc).lower()

        # 401 Unauthorized: Invalid credentials or missing/bad token
        if "credentials" in msg or "token" in msg or "sign in" in msg:
            return json_response("unauthorized", status=401)
        
        # 403 Forbidden: Valid user but lacks necessary permissions
        if "permission" in msg or "forbidden" in msg or "access denied" in msg:
            return json_response("forbidden", status=403)
        
        # 404 Not Found: Requested resource does not exist in DB
        if "not found" in msg:
            return json_response("not_found", status=404)
        
        # 409 Conflict: Current server state conflicts with request (e.g., user exists)
        if "exists" in msg or "conflict" in msg:
            return json_response("user_exists", status=409)

        # 422 Unprocessable Entity: Valid syntax but invalid semantics (e.g., bad email format)
        if "format" in msg or "length" in msg or "invalid email" in msg:
            return json_response("unprocessable_entity", status=422)
        
        # 400 Bad Request: Fallback for malformed requests (e.g., missing required fields)
        return json_response("bad_request", status=400)

    except Exception as exc:
        msg = str(exc).lower()
        
        # 503 Service Unavailable: Infrastructure failure (e.g., database down)
        if "database" in msg or "sqlite" in msg or "connection" in msg:
            return json_response("service_unavailable", status=503)

        # 500 Internal Server Error: Unhandled catastrophic failure
        return json_response("server_error", status=500)
    
    
def get_token_from_header() -> str:
    """
    Extract and return the Authorization token from the request headers.
    """
    return request.headers.get("Authorization", "")


@sock.route('/echo')
def echo(ws):
    """
    Handle WebSocket connections for the auto-logout functionality.
    """
    # The client must send their session token immediately upon connection
    data = ws.receive()
    msg = json.loads(data)
    token = msg.get('token')

    # Use the existing auth_service from the composition root
    user_email = auth_service.get_user_data_by_token(token).get("email") if token else None

    if user_email:
        # AUTO-LOGOUT LOGIC
        if user_email in active_sockets:
            try:
                active_sockets[user_email].send("logout")
                active_sockets[user_email].close()
            except Exception:
                pass

        active_sockets[user_email] = ws

        try:
            while True:
                ws.receive()
        except Exception:
            if user_email in active_sockets and active_sockets[user_email] == ws:
                del active_sockets[user_email]


@app.route("/")
def root():
    """
    Serve the main client HTML file
    """
    return app.send_static_file("client.html")


@app.route("/sign_in", methods=["POST"])
def sign_in():
    """
    Authenticate a user and return a session token.
    """
    body = request.get_json(force=True, silent=True) or {}
    username = body.get("username")
    password = body.get("password")
    
    return handle_use_case_call(
        auth_service.sign_in,
        username,
        password,
        header_builder=lambda token: {"Authorization": token},
    )


@app.route("/sign_up", methods=["POST"])
def sign_up():
    """
    Register a new user in the system.
    """
    body = request.get_json(force=True, silent=True) or {}
    
    return handle_use_case_call(
        auth_service.sign_up,
        body.get("email"),
        body.get("password"),
        body.get("firstname"),
        body.get("familyname"),
        body.get("gender"),
        body.get("city"),
        body.get("country"),
    )


@app.route("/sign_out", methods=["DELETE"])
def sign_out():
    """
    Invalidate the user's current session token.
    """
    token = get_token_from_header()
    return handle_use_case_call(auth_service.sign_out, token)


@app.route("/change_password", methods=["PUT"])
def change_password():
    """
    Update the password for the currently authenticated user.
    """
    token = get_token_from_header()
    body = request.get_json(force=True, silent=True) or {}
    oldpassword = body.get("oldPassword")
    newpassword = body.get("newPassword")
    
    return handle_use_case_call(
        auth_service.change_password, 
        token,
        oldpassword, 
        newpassword
    )


@app.route("/get_user_data_by_token", methods=["GET"])
def get_user_data_by_token():
    """
    Retrieve profile data for the currently logged-in user.
    """
    token = get_token_from_header()
    return handle_use_case_call(auth_service.get_user_data_by_token, token)


@app.route("/get_user_data_by_email/<email>", methods=["GET"])
def get_user_data_by_email(email: str):
    """
    Retrieve profile data for a specific user by their email.
    """
    token = get_token_from_header()
    return handle_use_case_call(
        auth_service.get_user_data_by_email, 
        token,
        email
    )


@app.route("/post_message", methods=["POST"])
def post_message():
    """
    Post a message to a user's wall.
    """
    token = get_token_from_header()
    body = request.get_json(force=True, silent=True) or {}
    message = body.get("message")
    email = body.get("email")
    
    return handle_use_case_call(
        message_service.post_message, 
        token, 
        message,
        email
    )


@app.route("/get_user_messages_by_token", methods=["GET"])
def get_user_messages_by_token():
    """
    Retrieve all wall messages for the currently logged-in user.
    """
    token = get_token_from_header()
    return handle_use_case_call(
        message_service.get_user_messages_by_token,
        token
    )


@app.route("/get_user_messages_by_email/<email>", methods=["GET"])
def get_user_messages_by_email(email: str):
    """
    Retrieve all wall messages for a specific user by their email.
    """
    token = get_token_from_header()
    return handle_use_case_call(
        message_service.get_user_messages_by_email,
        token, 
        email
    )


if __name__ == "__main__":
    app.run(debug=True)
    