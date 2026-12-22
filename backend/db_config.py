"""
db_config.py — Database configuration helper for MySQL.

Builds the SQLAlchemy DATABASE_URL from individual env-vars
(DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME) so credentials
are never hardcoded in source.

If DATABASE_URL is already set in the environment, it takes precedence.
"""
import os
from urllib.parse import quote_plus


def build_database_url() -> str:
    """
    Return a fully-formed SQLAlchemy connection string.

    Priority:
      1. DATABASE_URL env-var (set directly)
      2. Assembled from DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME
      3. SQLite fallback for local dev without MySQL installed
    """
    # 1 — explicit override
    explicit = os.getenv('DATABASE_URL', '').strip()
    if explicit:
        if explicit.startswith('postgres://'):
            explicit = explicit.replace('postgres://', 'postgresql://', 1)
        return explicit

    host     = os.getenv('DB_HOST',     '').strip()
    port     = os.getenv('DB_PORT',     '3306')
    user     = os.getenv('DB_USER',     'root')
    password = os.getenv('DB_PASSWORD', '').strip()
    name     = os.getenv('DB_NAME',     'research_funding_db')

    # 3 — SQLite fallback when no MySQL credentials are configured
    if not host and not password:
        import warnings
        db_path = os.path.join(os.path.dirname(__file__), 'instance', 'rfp.db')
        os.makedirs(os.path.dirname(db_path), exist_ok=True)
        warnings.warn(
            f'No MySQL credentials found. Using SQLite fallback: {db_path}\n'
            'To use MySQL, set DB_HOST, DB_USER, DB_PASSWORD, DB_NAME in your .env file.',
            RuntimeWarning, stacklevel=2
        )
        return f'sqlite:///{db_path}'

    if not host:
        host = 'localhost'

    if not password:
        # Warn but do not crash — MySQL may allow passwordless root locally
        import warnings
        warnings.warn(
            'DB_PASSWORD is not set. MySQL connection may fail. '
            'Set DB_PASSWORD in your .env file.',
            RuntimeWarning, stacklevel=2
        )

    # URL-encode password to handle special characters safely
    encoded_pw = quote_plus(password)
    return f'mysql+pymysql://{user}:{encoded_pw}@{host}:{port}/{name}?charset=utf8mb4'


def get_engine_options() -> dict:
    """
    SQLAlchemy engine keyword args tuned for MySQL.
    For SQLite (fallback mode), only 'echo' is applicable.
    pool_recycle prevents "MySQL server has gone away" errors on idle connections.
    """
    # Detect whether we're using SQLite (fallback) or MySQL
    db_url = os.getenv('DATABASE_URL', '').strip()
    is_sqlite = db_url.startswith('sqlite') or (
        not os.getenv('DB_HOST', '').strip() and not os.getenv('DB_PASSWORD', '').strip()
    )

    if is_sqlite:
        return {
            'echo': os.getenv('FLASK_ENV') == 'development',
        }

    return {
        'pool_recycle':  int(os.getenv('DB_POOL_RECYCLE', 280)),
        'pool_pre_ping': True,          # test connection liveness before use
        'pool_size':     5,
        'max_overflow':  int(os.getenv('DB_MAX_OVERFLOW', 10)),
        'echo':          os.getenv('FLASK_ENV') == 'development',  # log SQL in dev
    }
