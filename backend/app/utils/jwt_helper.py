"""
JWT helpers — issue and verify tokens without flask-jwt-extended.
Keeps dependency list minimal.
"""
import os
import jwt
from datetime import datetime, timedelta, timezone
from functools import wraps
from flask import request, jsonify, current_app
from app.models.user import User


def _secret() -> str:
    return current_app.config.get('JWT_SECRET_KEY', current_app.config['SECRET_KEY'])


def generate_token(user_id: int, role: str) -> str:
    """Return a signed JWT valid for JWT_EXPIRY_HOURS hours."""
    hours   = current_app.config.get('JWT_EXPIRY_HOURS', 24)
    payload = {
        'sub':  user_id,
        'role': role,
        'iat':  datetime.now(timezone.utc),
        'exp':  datetime.now(timezone.utc) + timedelta(hours=hours),
    }
    return jwt.encode(payload, _secret(), algorithm='HS256')


def decode_token(token: str) -> dict:
    """Decode and validate a JWT. Raises jwt.exceptions on failure."""
    return jwt.decode(token, _secret(), algorithms=['HS256'])


def _get_token_from_request() -> str | None:
    auth = request.headers.get('Authorization', '')
    if auth.startswith('Bearer '):
        return auth[7:]
    # Also accept cookie-based token for same-origin HTML pages
    return request.cookies.get('rfp_token')


def login_required(f):
    """Route decorator — requires a valid Bearer JWT."""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = _get_token_from_request()
        if not token:
            return jsonify({'error': 'Authentication required.', 'code': 'MISSING_TOKEN'}), 401
        try:
            payload = decode_token(token)
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Session expired. Please log in again.', 'code': 'TOKEN_EXPIRED'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'error': 'Invalid token.', 'code': 'INVALID_TOKEN'}), 401

        from flask import current_app
        from app import db
        user = db.session.get(User, payload['sub'])
        if not user or not user.is_active:
            return jsonify({'error': 'User not found or inactive.', 'code': 'USER_NOT_FOUND'}), 401

        # Inject user into request context
        request.current_user = user
        return f(*args, **kwargs)
    return decorated


def roles_required(*roles):
    """Route decorator — restricts to specific roles (applied after login_required)."""
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            user = getattr(request, 'current_user', None)
            if not user:
                return jsonify({'error': 'Authentication required.'}), 401
            if user.role not in roles:
                return jsonify({'error': 'You do not have permission to access this resource.', 'code': 'FORBIDDEN'}), 403
            return f(*args, **kwargs)
        return decorated
    return decorator
