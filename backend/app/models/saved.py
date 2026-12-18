"""
SavedFunding model  ·  MySQL table: saved_funding
Replaces the old SavedOpportunity model (table was saved_opportunities).
"""
from datetime import datetime
from app import db


class SavedFunding(db.Model):
    __tablename__ = 'saved_funding'

    # ── Columns ───────────────────────────────────────────────
    id          = db.Column('id',         db.Integer,  primary_key=True, autoincrement=True)
    user_id     = db.Column('user_id',    db.Integer,
                            db.ForeignKey('users.user_id', ondelete='CASCADE'),
                            nullable=False, index=True)
    funding_id  = db.Column('funding_id', db.Integer,
                            db.ForeignKey('funding_opportunities.funding_id', ondelete='CASCADE'),
                            nullable=False)
    saved_at    = db.Column('saved_at',   db.DateTime, nullable=False, default=datetime.utcnow)

    # ── Unique constraint ─────────────────────────────────────
    __table_args__ = (
        db.UniqueConstraint('user_id', 'funding_id', name='uq_sf_user_funding'),
    )

    # ── Relationships ─────────────────────────────────────────
    user        = db.relationship('User',              back_populates='saved_fundings')
    opportunity = db.relationship('FundingOpportunity', back_populates='saved_by_users')

    def __repr__(self) -> str:
        return f'<SavedFunding user={self.user_id} funding={self.funding_id}>'
