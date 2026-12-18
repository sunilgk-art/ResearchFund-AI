"""
Notification model  ·  MySQL table: notifications
"""
from datetime import datetime
from app import db


class Notification(db.Model):
    __tablename__ = 'notifications'

    # ── Columns ───────────────────────────────────────────────
    notification_id   = db.Column('notification_id',   db.Integer, primary_key=True, autoincrement=True)
    user_id           = db.Column('user_id',           db.Integer,
                                  db.ForeignKey('users.user_id', ondelete='CASCADE'),
                                  nullable=False, index=True)
    message           = db.Column('message',           db.String(500), nullable=False)
    notification_type = db.Column('notification_type',
                                  db.Enum('deadline','new_grant','proposal_status',
                                          'recommendation','system'),
                                  nullable=False, default='system')
    is_read           = db.Column('is_read',           db.Boolean,  nullable=False, default=False)
    link              = db.Column('link',              db.String(300), nullable=True)
    created_at        = db.Column('created_at',        db.DateTime, nullable=False, default=datetime.utcnow)

    # ── Relationship ──────────────────────────────────────────
    user = db.relationship('User', back_populates='notifications')

    # ── Property alias ────────────────────────────────────────
    @property
    def id(self):
        return self.notification_id

    # ── Serialisation ─────────────────────────────────────────
    def to_dict(self) -> dict:
        return {
            'id':                self.notification_id,
            'notification_id':   self.notification_id,
            'message':           self.message,
            'notification_type': self.notification_type,
            'is_read':           self.is_read,
            'link':              self.link,
            'created_at':        self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f'<Notification {self.notification_id}: {self.message[:40]}>'
