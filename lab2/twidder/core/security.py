#This python file is focus on hashing passwaord ( no more plain text) and the token generation
#For security reasons , it is always better to dont't save password as plain text
#Imports 
from __future__ import annotations

import secrets #remember to py -m pip install werkzeug in the terminal
from werkzeug.security import generate_password_hash, check_password_hash

#Functions : Now we create the functions for hashing passwords and create tokens 

def hash_password(password: str) -> str:
    return generate_password_hash(password) #No more the password itself but a hashed str


def check_password(pwhash: str, password: str) -> bool:
    return check_password_hash(pwhash, password) #We compare the user password with the hash password 

def generate_token() -> str:
    return secrets.token_hex(32)#We create a token 