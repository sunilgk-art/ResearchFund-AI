"""
Profile routes — MySQL edition
GET   /api/profile/              get current user profile
PUT   /api/profile/              update profile
PUT   /api/profile/password      change password
DELETE /api/profile/             deactivate account
"""
from flask import Blueprint, request
from app import db
from app.models.user import User
from app.utils.jwt_helper  import login_required
from app.utils.validators  import (required_fields, validate_email,
                                   validate_password, validate_role,
                                   sanitise_string)
from app.utils.responses   import ok, error, no_content

profile_bp = Blueprint('profile', __name__)


# ── GET /api/profile/ ─────────────────────────────────────────
@profile_bp.route('/', methods=['GET'])
@login_required
def get_profile():
    return ok(request.current_user.to_dict(include_private=True))


# ── PUT /api/profile/ ─────────────────────────────────────────
@profile_bp.route('/', methods=['PUT'])
@login_required
def update_profile():
    user = request.current_user
    data = request.get_json(silent=True) or {}

    # Email uniqueness check if changed
    new_email = sanitise_string(data.get('email', '')).lower()
    if new_email and new_email != user.email:
        if not validate_email(new_email):
            return error('Invalid email address.', 400)
        if User.query.filter_by(email=new_email).first():
            return error('Email already in use by another account.', 409)
        user.email = new_email

    if 'full_name'  in data: user.full_name       = sanitise_string(data['full_name'], 150)
    if 'phone'      in data: user.phone           = sanitise_string(data['phone'], 30) or None
    if 'institution'in data: user.institution     = sanitise_string(data['institution'], 200) or None
    if 'department' in data: user.department      = sanitise_string(data['department'], 200) or None
    if 'bio'        in data: user.bio             = sanitise_string(data['bio'], 1000) or None
    if 'orcid'      in data: user.orcid           = sanitise_string(data['orcid'], 40) or None
    if 'website'    in data: user.website         = sanitise_string(data['website'], 200) or None

    # Accept 'domain' or 'research_domain'
    domain_val = data.get('research_domain') or data.get('domain')
    if domain_val is not None:
        user.research_domain = sanitise_string(domain_val, 100) or None

    # Interests — accept list or comma string
    if 'interests' in data:
        interests = data['interests']
        if isinstance(interests, list):
            interests = ', '.join(interests)
        user.interests = sanitise_string(interests, 500) or None

    if 'role' in data:
        role = sanitise_string(data['role']).lower()
        if not validate_role(role):
            return error('Invalid role.', 400)
        user.role = role

    db.session.commit()
    return ok(user.to_dict(include_private=True), 'Profile updated successfully.')


# ── PUT /api/profile/password ─────────────────────────────────
@profile_bp.route('/password', methods=['PUT'])
@login_required
def change_password():
    user = request.current_user
    data = request.get_json(silent=True) or {}

    missing = required_fields(data, ['current_password', 'new_password'])
    if missing:
        return error(f'Missing required fields: {", ".join(missing)}', 400)

    if not user.check_password(data['current_password']):
        return error('Current password is incorrect.', 400)

    pwd_errors = validate_password(data['new_password'])
    if pwd_errors:
        return error(' '.join(pwd_errors), 400)

    user.set_password(data['new_password'])
    db.session.commit()
    return ok(message='Password changed successfully.')


# ── DELETE /api/profile/ ──────────────────────────────────────
@profile_bp.route('/', methods=['DELETE'])
@login_required
def delete_account():
    user = request.current_user
    data = request.get_json(silent=True) or {}

    if not user.check_password(data.get('password', '')):
        return error('Password is required to delete your account.', 400)

    user.is_active = False
    db.session.commit()
    return ok(message='Account deactivated successfully.')
