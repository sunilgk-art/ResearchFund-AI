"""
User model  ·  MySQL table: users
Columns match schema.sql exactly (user_id, research_domain, …).
"""
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash
from app import db


class User(db.Model):
    __tablename__ = 'users'

    # ── Primary key ───────────────────────────────────────────
    user_id         = db.Column('user_id',        db.Integer,      primary_key=True, autoincrement=True)

    # ── Core identity ─────────────────────────────────────────
    full_name       = db.Column('full_name',       db.String(150),  nullable=False)
    email           = db.Column('email',           db.String(150),  nullable=False, unique=True, index=True)
    password_hash   = db.Column('password_hash',   db.String(256),  nullable=False)

    # ── Contact & personal ────────────────────────────────────
    phone           = db.Column('phone',           db.String(30),   nullable=True)
    role            = db.Column('role',            db.Enum('student','researcher','professor','admin'),
                                nullable=False, default='researcher')

    # ── Academic profile ──────────────────────────────────────
    institution     = db.Column('institution',     db.String(200),  nullable=True)
    department      = db.Column('department',      db.String(200),  nullable=True)
    research_domain = db.Column('research_domain', db.String(100),  nullable=True, index=True)
    interests       = db.Column('interests',       db.Text,         nullable=True)   # comma-separated
    bio             = db.Column('bio',             db.Text,         nullable=True)
    orcid           = db.Column('orcid',           db.String(40),   nullable=True)
    website         = db.Column('website',         db.String(200),  nullable=True)

    # ── Status & timestamps ───────────────────────────────────
    is_active       = db.Column('is_active',       db.Boolean,      nullable=False, default=True)
    created_at      = db.Column('created_at',      db.DateTime,     nullable=False, default=datetime.utcnow)
    updated_at      = db.Column('updated_at',      db.DateTime,     nullable=False,
                                default=datetime.utcnow, onupdate=datetime.utcnow)

    # ── Relationships ─────────────────────────────────────────
    proposals       = db.relationship('Proposal',          back_populates='author',
                                      lazy='dynamic', cascade='all, delete-orphan')
    saved_fundings  = db.relationship('SavedFunding',      back_populates='user',
                                      lazy='dynamic', cascade='all, delete-orphan')
    notifications   = db.relationship('Notification',      back_populates='user',
                                      lazy='dynamic', cascade='all, delete-orphan')
    publications    = db.relationship('Publication',       back_populates='author',
                                      lazy='dynamic', cascade='all, delete-orphan')

    # ── Password helpers ──────────────────────────────────────
    def set_password(self, password: str) -> None:
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    # ── Serialisation ─────────────────────────────────────────
    def to_dict(self, include_private: bool = False) -> dict:
        data = {
            'id':              self.user_id,          # keep 'id' for frontend compatibility
            'user_id':         self.user_id,
            'full_name':       self.full_name,
            'email':           self.email,
            'role':            self.role,
            'institution':     self.institution,
            'department':      self.department,
            'domain':          self.research_domain,  # alias for frontend
            'research_domain': self.research_domain,
            'interests':       [i.strip() for i in (self.interests or '').split(',') if i.strip()],
            'bio':             self.bio,
            'orcid':           self.orcid,
            'website':         self.website,
            'created_at':      self.created_at.isoformat() if self.created_at else None,
        }
        if include_private:
            data['phone'] = self.phone
        return data

    def __repr__(self) -> str:
        return f'<User {self.user_id}: {self.email}>'
