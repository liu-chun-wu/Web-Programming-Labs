"""Flask inbound adapter and composition root."""
from __future__ import annotations

from typing import Any, Tuple

from flask import Flask, jsonify, request  #for sending data as JSON formaat
from flask_sock import Sock
import json

#We use al the functions defined on the core .
from twidder.adapters.sqlite_repo import SQLiteRepo
from twidder.core.errors import DomainError, error_message
from twidder.core.services.auth_user_service import AuthUserService
from twidder.core.services.message_service import MessageService

active_sockets = {
}  #This is the diccionary that will help for having only one session on the server
#Create the connection with flask
app = Flask(__name__)
sock = Sock(app)

# Composition root. This is where actually everything connects . It we
# would like to change the Database  it is only necessary to change this parte
repo = SQLiteRepo(db_path="database.db")
auth_service = AuthUserService(user_repo=repo, token_repo=repo)
message_service = MessageService(user_repo=repo,
                                 token_repo=repo,
                                 message_repo=repo)


#for getting answers more easy and clear in json
def json_response(
    success: bool,
    message: str,
    data: Any = None,
    status: int = 200,
    headers: dict | None = None,
):
    response = jsonify({"success": success, "message": message, "data": data})
    if headers:
        response.headers.update(headers)
    return response, status


#we manage all errors with this function , so we don't need to write try everytime
def handle_use_case_call(func, *args, header_builder=None, **kwargs):
    try:
        result = func(*args, **kwargs)
        headers = header_builder(result) if header_builder else None
        return json_response(True, "OK", result, headers=headers)
    except NotImplementedError as exc:
        return json_response(False, str(exc), None, status=501)
    except DomainError as exc:
        return json_response(False, error_message(exc), None, status=200)
    except Exception as exc:  # pragma: no cover - generic safety net
        return json_response(False,
                             f"Unexpected error: {exc}",
                             None,
                             status=500)


def get_token_from_header() -> str:
    return request.headers.get("Authorization", "")


@sock.route('/echo')
def echo(ws):
    # The client must send their session token immediately upon connection
    data = ws.receive()
    msg = json.loads(data)
    token = msg.get('token')

    # Use the existing auth_service from the composition root
    user_email = auth_service.get_user_data_by_token(token).get(
        "email") if token else None

    if user_email:
        #AUTO-LOGOUT LOGIC
        if user_email in active_sockets:
            try:
                active_sockets[user_email].send("logout")
                active_sockets[user_email].close()
            except:
                pass

        active_sockets[user_email] = ws

        try:
            while True:
                ws.receive()
        except:
            if user_email in active_sockets and active_sockets[
                    user_email] == ws:
                del active_sockets[user_email]


@app.route("/")
def root():
    return app.send_static_file("client.html")


@app.route("/sign_in", methods=["POST"])
def sign_in():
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
    token = get_token_from_header()
    return handle_use_case_call(auth_service.sign_out, token)


@app.route("/change_password", methods=["PUT"])
def change_password():
    token = get_token_from_header()
    body = request.get_json(force=True, silent=True) or {}
    oldpassword = body.get("oldPassword")
    newpassword = body.get("newPassword")
    return handle_use_case_call(auth_service.change_password, token,
                                oldpassword, newpassword)


@app.route("/get_user_data_by_token", methods=["GET"])
def get_user_data_by_token():
    token = get_token_from_header()
    return handle_use_case_call(auth_service.get_user_data_by_token, token)


@app.route("/get_user_data_by_email/<email>", methods=["GET"])
def get_user_data_by_email(email: str):
    token = get_token_from_header()
    return handle_use_case_call(auth_service.get_user_data_by_email, token,
                                email)


@app.route("/post_message", methods=["POST"])
def post_message():
    token = get_token_from_header()
    body = request.get_json(force=True, silent=True) or {}
    message = body.get("message")
    email = body.get("email")
    return handle_use_case_call(message_service.post_message, token, message,
                                email)


@app.route("/get_user_messages_by_token", methods=["GET"])
def get_user_messages_by_token():
    token = get_token_from_header()
    return handle_use_case_call(message_service.get_user_messages_by_token,
                                token)


@app.route("/get_user_messages_by_email/<email>", methods=["GET"])
def get_user_messages_by_email(email: str):
    token = get_token_from_header()
    return handle_use_case_call(message_service.get_user_messages_by_email,
                                token, email)


if __name__ == "__main__":
    app.run(debug=True)
