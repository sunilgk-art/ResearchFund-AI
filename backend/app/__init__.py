"""
Flask Application Factory — MySQL edition
"""
import os
from flask import Flask, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_migrate import Migrate
from dotenv import load_dotenv

# Load .env
load_dotenv()

# Extension instances (initialised in create_app)
db      = SQLAlchemy()
migrate = Migrate()


def create_app(config_overrides: dict = None) -> Flask:
    """
    Create and configure the Flask application.
    Optional config_overrides dict is applied last (useful for tests).
    """
    from db_config import build_database_url, get_engine_options

    app = Flask(__name__, static_folder=None)

    # ── Core config ───────────────────────────────────────────
    app.config['SECRET_KEY']                     = os.getenv('SECRET_KEY', 'dev-secret-change-me')
    app.config['SQLALCHEMY_DATABASE_URI']        = build_database_url()
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    app.config['SQLALCHEMY_ENGINE_OPTIONS']      = get_engine_options()
    app.config['JWT_SECRET_KEY']                 = os.getenv('JWT_SECRET_KEY', app.config['SECRET_KEY'])
    app.config['JWT_EXPIRY_HOURS']               = int(os.getenv('JWT_EXPIRY_HOURS', 24))
    app.config['DEFAULT_PAGE_SIZE']              = int(os.getenv('DEFAULT_PAGE_SIZE', 12))

    if config_overrides:
        app.config.update(config_overrides)

    # ── CORS ──────────────────────────────────────────────────
    raw_origins  = os.getenv('CORS_ORIGINS', '*')
    allowed_origins = [o.strip() for o in raw_origins.split(',')] if raw_origins != '*' else '*'
    CORS(app,
         resources={r'/api/*': {'origins': allowed_origins}},
         supports_credentials=True,
         allow_headers=['Content-Type', 'Authorization', 'X-Gemini-Api-Key', 'X-Gemini-Model'],
         methods=['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'])

    # ── Database ──────────────────────────────────────────────
    db.init_app(app)
    migrate.init_app(app, db)

    # ── Register blueprints ───────────────────────────────────
    from app.routes.auth          import auth_bp
    from app.routes.funding       import funding_bp
    from app.routes.proposals     import proposals_bp
    from app.routes.dashboard     import dashboard_bp
    from app.routes.profile       import profile_bp
    from app.routes.notifications import notifications_bp
    from app.routes.ai            import ai_bp
    from app.routes.admin         import admin_bp
    from app.routes.publications  import publications_bp

    app.register_blueprint(auth_bp,          url_prefix='/api/auth')
    app.register_blueprint(funding_bp,        url_prefix='/api/funding')
    app.register_blueprint(proposals_bp,      url_prefix='/api/proposals')
    app.register_blueprint(dashboard_bp,      url_prefix='/api/dashboard')
    app.register_blueprint(profile_bp,        url_prefix='/api/profile')
    app.register_blueprint(notifications_bp,  url_prefix='/api/notifications')
    app.register_blueprint(ai_bp,             url_prefix='/api/ai')
    app.register_blueprint(admin_bp,          url_prefix='/api/admin')
    app.register_blueprint(publications_bp,   url_prefix='/api/publications')

    # ── Health check ─────────────────────────────────────────
    @app.route('/api/health')
    def health():
        db_ok = False
        db_type = 'unknown'
        try:
            db.session.execute(db.text('SELECT 1'))
            db_ok   = True
            uri     = app.config['SQLALCHEMY_DATABASE_URI']
            db_type = 'mysql'   if 'mysql'  in uri else \
                      'sqlite'  if 'sqlite' in uri else 'other'
        except Exception:
            pass
        return jsonify({
            'status':   'ok',
            'version':  '1.0.0',
            'database': db_type,
            'db_online': db_ok,
        }), 200

    # ── Global error handlers ─────────────────────────────────
    from app.utils.errors import register_error_handlers
    register_error_handlers(app)

    # ── Create tables if they don't exist (dev convenience) ───
    with app.app_context():
        try:
            db.create_all()
        except Exception as exc:
            app.logger.warning(f'db.create_all() skipped: {exc}')

    return app
