from flask import Flask, request, jsonify
from functools import wraps
from copy import deepcopy
import secrets


app = Flask(__name__)


# Sample users

USERS = {
    1: {
        "id": 1,
        "name": "Admin",
        "email": "admin@example.test",
        "role": "admin"
    },
    2: {
        "id": 2,
        "name": "Customer A",
        "email": "usera@example.test",
        "role": "user"
    },
    3: {
        "id": 3,
        "name": "Customer B",
        "email": "userb@example.test",
        "role": "user"
    }
}


# Sample orders

ORDERS = {
    101: {
        "id": 101,
        "owner_id": 2,
        "product": "Laptop",
        "price": 45000
    },
    102: {
        "id": 102,
        "owner_id": 3,
        "product": "Mobile",
        "price": 25000
    }
}


# Demo credentials

PASSWORDS = {
    "admin@example.test": "Admin123!",
    "usera@example.test": "UserA123!",
    "userb@example.test": "UserB123!"
}


TOKENS = {
    "demo-admin-token": 1,
    "demo-user-a-token": 2,
    "demo-user-b-token": 3
}


REFRESH_TOKENS = {}

ORIGINAL_USERS = deepcopy(USERS)
ORIGINAL_TOKENS = deepcopy(TOKENS)


# Authentication helpers

def get_current_user():

    header = request.headers.get("Authorization", "")

    if not header.startswith("Bearer "):
        return None

    token = header[7:]

    user_id = TOKENS.get(token)

    return USERS.get(user_id)


def require_auth(function):

    @wraps(function)
    def wrapper(*args, **kwargs):

        user = get_current_user()

        if not user:
            return jsonify({
                "error": "Authentication required"
            }), 401

        return function(user, *args, **kwargs)

    return wrapper


# Health endpoint

@app.get("/api/health")
def health():

    return jsonify({
        "success": True,
        "application": "AuthZ Hunter Sample API",
        "status": "online",
        "environment": "local lab"
    })


# Login

@app.post("/api/login")
def login():

    data = request.get_json(silent=True) or {}

    email = data.get("email")
    password = data.get("password")

    if not email or PASSWORDS.get(email) != password:
        return jsonify({
            "error": "Invalid credentials"
        }), 401

    user = next(
        (
            user for user in USERS.values()
            if user["email"] == email
        ),
        None
    )

    if not user:
        return jsonify({
            "error": "User not found"
        }), 401

    access_token = secrets.token_urlsafe(32)
    refresh_token = secrets.token_urlsafe(32)

    TOKENS[access_token] = user["id"]
    REFRESH_TOKENS[refresh_token] = user["id"]

    return jsonify({
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "Bearer",
        "user": user
    })


# Token refresh

@app.post("/api/refresh")
def refresh():

    data = request.get_json(silent=True) or {}

    refresh_token = data.get("refresh_token")

    user_id = REFRESH_TOKENS.pop(
        refresh_token,
        None
    )

    if not user_id:
        return jsonify({
            "error": "Invalid refresh token"
        }), 401

    access_token = secrets.token_urlsafe(32)
    new_refresh_token = secrets.token_urlsafe(32)

    TOKENS[access_token] = user_id
    REFRESH_TOKENS[new_refresh_token] = user_id

    return jsonify({
        "access_token": access_token,
        "refresh_token": new_refresh_token
    })


# Current user profile

@app.get("/api/profile")
@require_auth
def profile(user):

    return jsonify(user)


# BOLA - Vulnerable endpoint

@app.get("/api/vulnerable/orders/<int:order_id>")
@require_auth
def vulnerable_order(user, order_id):

    order = ORDERS.get(order_id)

    if not order:
        return jsonify({
            "error": "Order not found"
        }), 404

    return jsonify(order)


# BOLA - Protected endpoint

@app.get("/api/secure/orders/<int:order_id>")
@require_auth
def secure_order(user, order_id):

    order = ORDERS.get(order_id)

    if not order:
        return jsonify({
            "error": "Order not found"
        }), 404

    if order["owner_id"] != user["id"]:
        return jsonify({
            "error": "Access denied"
        }), 403

    return jsonify(order)


# BFLA - Vulnerable endpoint

@app.get("/api/vulnerable/admin/users")
@require_auth
def vulnerable_admin(user):

    return jsonify({
        "users": list(USERS.values())
    })


# BFLA - Protected endpoint

@app.get("/api/secure/admin/users")
@require_auth
def secure_admin(user):

    if user["role"] != "admin":
        return jsonify({
            "error": "Administrator required"
        }), 403

    return jsonify({
        "users": list(USERS.values())
    })


# Mass Assignment - Vulnerable endpoint

@app.patch("/api/vulnerable/profile")
@require_auth
def vulnerable_profile(user):

    data = request.get_json(silent=True) or {}

    for field in ("name", "role"):

        if field in data:
            user[field] = data[field]

    return jsonify({
        "message": "Profile updated",
        "user": user
    })


# Mass Assignment - Protected endpoint

@app.patch("/api/secure/profile")
@require_auth
def secure_profile(user):

    data = request.get_json(silent=True) or {}

    if set(data) - {"name"}:
        return jsonify({
            "error": "Protected field modification"
        }), 403

    if "name" in data:
        user["name"] = data["name"]

    return jsonify({
        "message": "Profile updated",
        "user": user
    })


# Missing authentication - Vulnerable endpoint

@app.get("/api/vulnerable/private")
def vulnerable_private():

    return jsonify({
        "message": "Private customer records",
        "users": list(USERS.values())
    })


# Missing authentication - Protected endpoint

@app.get("/api/secure/private")
@require_auth
def secure_private(user):

    return jsonify({
        "message": "Private customer record",
        "user": user
    })


# Reset local lab data

@app.post("/api/lab/reset")
def reset_lab():

    USERS.clear()
    USERS.update(deepcopy(ORIGINAL_USERS))

    TOKENS.clear()
    TOKENS.update(deepcopy(ORIGINAL_TOKENS))

    REFRESH_TOKENS.clear()

    return jsonify({
        "success": True,
        "message": "Lab reset successfully"
    })


if __name__ == "__main__":

    print("=" * 50)
    print(" AUTHZ HUNTER - SAMPLE API")
    print(" Environment: Local Security Lab")
    print(" URL: http://127.0.0.1:8000")
    print("=" * 50)

    app.run(
        host="127.0.0.1",
        port=8000,
        debug=False,
        threaded=False
    )
