"""
Shared response helpers — keep response shapes consistent.
"""
from flask import jsonify
from typing import Any


def ok(data: Any = None, message: str = None, status: int = 200):
    payload = {}
    if message:
        payload['message'] = message
    if data is not None:
        payload['data'] = data
    return jsonify(payload), status


def created(data: Any = None, message: str = 'Created successfully.'):
    return ok(data, message, 201)


def no_content():
    return '', 204


def error(message: str, status: int = 400, code: str = None):
    payload = {'error': message}
    if code:
        payload['code'] = code
    return jsonify(payload), status


def paginated(items: list, total: int, page: int, per_page: int):
    return jsonify({
        'data':       items,
        'total':      total,
        'page':       page,
        'per_page':   per_page,
        'total_pages': -(-total // per_page),  # ceil division
    }), 200
