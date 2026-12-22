"""
Authentication routes — MySQL edition
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
"""
from flask import Blueprint, request
import re
from app import db
from app.models.user import User
from app.utils.jwt_helper import generate_token, login_required
from app.utils.validators import (required_fields, validate_email,
                                   validate_password, validate_role,
                                   sanitise_string)
from app.utils.responses import ok, created, error

auth_bp = Blueprint('auth', __name__)


# ── POST /api/auth/register ───────────────────────────────────
@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json(silent=True) or {}

    missing = required_fields(data, ['full_name', 'email', 'password', 'role'])
    if missing:
        return error(f'Missing required fields: {", ".join(missing)}', 400)

    email    = sanitise_string(data['email']).lower()
    password = data['password']
    role     = sanitise_string(data.get('role', 'researcher')).lower()

    if not validate_email(email):
        return error('Invalid email address.', 400)

    pwd_errors = validate_password(password)
    if pwd_errors:
        return error(' '.join(pwd_errors), 400)

    if not validate_role(role):
        return error('Invalid role. Must be one of: student, researcher, professor, admin.', 400)

    phone = sanitise_string(data.get('phone', ''), 30)
    if phone and not re.fullmatch(r'\d{10}', phone):
        return error('Mobile number must be exactly 10 digits.', 400)

    # Duplicate email check
    if User.query.filter_by(email=email).first():
        return error('An account with this email already exists.', 409)

    user = User(
        full_name       = sanitise_string(data['full_name'], 150),
        email           = email,
        role            = role,
        phone           = phone or None,
        institution     = sanitise_string(data.get('institution', ''), 200) or None,
        department      = sanitise_string(data.get('department', ''), 200) or None,
        research_domain = sanitise_string(data.get('domain', data.get('research_domain', '')), 100) or None,
        interests       = sanitise_string(data.get('interests', ''), 500) or None,
        bio             = sanitise_string(data.get('bio', ''), 1000) or None,
        orcid           = sanitise_string(data.get('orcid', ''), 40) or None,
        website         = sanitise_string(data.get('website', ''), 200) or None,
    )
    user.set_password(password)

    db.session.add(user)
    db.session.commit()

    token = generate_token(user.user_id, user.role)
    return created({
        'token': token,
        'user':  user.to_dict(include_private=True)
    }, 'Account created successfully.')


# ── POST /api/auth/login ──────────────────────────────────────
@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json(silent=True) or {}

    missing = required_fields(data, ['email', 'password'])
    if missing:
        return error(f'Missing required fields: {", ".join(missing)}', 400)

    email = sanitise_string(data['email']).lower()
    user  = User.query.filter_by(email=email).first()

    if not user or not user.check_password(data['password']):
        return error('Invalid email or password.', 401)

    if not user.is_active:
        return error('Your account has been deactivated. Contact support.', 403)

    token = generate_token(user.user_id, user.role)
    return ok({
        'token': token,
        'user':  user.to_dict(include_private=True)
    }, 'Login successful.')


# ── POST /api/auth/logout ─────────────────────────────────────
@auth_bp.route('/logout', methods=['POST'])
@login_required
def logout():
    return ok(message='Logged out successfully.')


# ── GET /api/auth/me ──────────────────────────────────────────
@auth_bp.route('/me', methods=['GET'])
@login_required
def me():
    return ok(request.current_user.to_dict(include_private=True))
