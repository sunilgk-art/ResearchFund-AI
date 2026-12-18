"""
Global error handlers registered on the Flask app.
"""
from flask import jsonify


def register_error_handlers(app):

    @app.errorhandler(400)
    def bad_request(e):
        return jsonify({'error': str(e.description) if hasattr(e, 'description') else 'Bad request.'}), 400

    @app.errorhandler(401)
    def unauthorized(e):
        return jsonify({'error': 'Authentication required.'}), 401

    @app.errorhandler(403)
    def forbidden(e):
        return jsonify({'error': 'You do not have permission to perform this action.'}), 403

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({'error': 'The requested resource was not found.'}), 404

    @app.errorhandler(405)
    def method_not_allowed(e):
        return jsonify({'error': 'Method not allowed.'}), 405

    @app.errorhandler(409)
    def conflict(e):
        return jsonify({'error': str(e.description) if hasattr(e, 'description') else 'Conflict.'}), 409

    @app.errorhandler(422)
    def unprocessable(e):
        return jsonify({'error': str(e.description) if hasattr(e, 'description') else 'Unprocessable entity.'}), 422

    @app.errorhandler(500)
    def server_error(e):
        return jsonify({'error': 'An internal server error occurred. Please try again later.'}), 500
