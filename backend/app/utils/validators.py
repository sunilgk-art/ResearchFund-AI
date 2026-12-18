"""
Input validation helpers used across all route modules.
"""
import re
from typing import Any

EMAIL_RE   = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
PHONE_RE   = re.compile(r'^[\d\s\-+()]{7,20}$')
DATE_RE    = re.compile(r'^\d{4}-\d{2}-\d{2}$')

VALID_ROLES   = {'student', 'researcher', 'professor', 'admin'}
VALID_STATUSES = {'draft', 'submitted', 'under_review', 'approved', 'rejected'}


def required_fields(data: dict, fields: list[str]) -> list[str]:
    """Return list of missing or blank required fields."""
    return [f for f in fields if not data.get(f, '')]


def validate_email(email: str) -> bool:
    return bool(EMAIL_RE.match(email or ''))


def validate_password(password: str) -> list[str]:
    """Return list of password rule violations."""
    errors = []
    if len(password) < 8:
        errors.append('Password must be at least 8 characters.')
    if not re.search(r'[A-Z]', password):
        errors.append('Password must contain at least one uppercase letter.')
    if not re.search(r'[a-z]', password):
        errors.append('Password must contain at least one lowercase letter.')
    if not re.search(r'\d', password):
        errors.append('Password must contain at least one digit.')
    return errors


def validate_role(role: str) -> bool:
    return (role or '').lower() in VALID_ROLES


def validate_date(date_str: str) -> bool:
    if not date_str:
        return True  # optional
    return bool(DATE_RE.match(date_str))


def sanitise_string(value: Any, max_len: int = 500) -> str:
    """Strip and truncate a string value."""
    return str(value or '').strip()[:max_len]


def sanitise_int(value: Any, default: int = 1, minimum: int = 1) -> int:
    try:
        return max(minimum, int(value))
    except (TypeError, ValueError):
        return default


def sanitise_float(value: Any, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default
