"""
FundingOpportunity model  ·  MySQL table: funding_opportunities
Columns match schema.sql exactly (funding_id, funding_amount, application_deadline, …).
"""
from datetime import datetime
from app import db


class FundingOpportunity(db.Model):
    __tablename__ = 'funding_opportunities'

    # ── Primary key ───────────────────────────────────────────
    funding_id           = db.Column('funding_id',           db.Integer,       primary_key=True, autoincrement=True)

    # ── Core info ─────────────────────────────────────────────
    title                = db.Column('title',                db.String(300),   nullable=False)
    organization         = db.Column('organization',         db.String(200),   nullable=False)
    description          = db.Column('description',          db.Text,          nullable=True)
    research_domain      = db.Column('research_domain',      db.String(100),   nullable=False, index=True)
    funding_amount       = db.Column('funding_amount',       db.Numeric(18,2), nullable=False, default=0)
    currency             = db.Column('currency',             db.String(10),    nullable=False, default='USD')

    # ── Application details ───────────────────────────────────
    eligibility          = db.Column('eligibility',          db.Text,          nullable=True)
    application_deadline = db.Column('application_deadline', db.Date,          nullable=True, index=True)
    application_link     = db.Column('application_link',     db.String(500),   nullable=True)

    # ── Classification ────────────────────────────────────────
    country              = db.Column('country',              db.String(100),   nullable=True, index=True)
    opp_type             = db.Column('opp_type',             db.String(100),   nullable=True)
    tags                 = db.Column('tags',                 db.String(500),   nullable=True)  # comma-separated
    status               = db.Column('status',               db.Enum('open','closed','closing-soon'),
                                     nullable=False, default='open')
    created_at           = db.Column('created_at',           db.DateTime,      nullable=False, default=datetime.utcnow)

    # ── Relationships ─────────────────────────────────────────
    saved_by_users  = db.relationship('SavedFunding',  back_populates='opportunity',
                                      lazy='dynamic', cascade='all, delete-orphan')
    proposals       = db.relationship('Proposal',       back_populates='opportunity', lazy='dynamic')

    # ── Serialisation ─────────────────────────────────────────
    def to_dict(self, saved: bool = False) -> dict:
        amount = float(self.funding_amount) if self.funding_amount is not None else 0
        return {
            'id':           self.funding_id,          # alias for frontend
            'funding_id':   self.funding_id,
            'title':        self.title,
            'organization': self.organization,
            'domain':       self.research_domain,     # alias
            'research_domain': self.research_domain,
            'amount':       amount,                   # alias
            'funding_amount': amount,
            'currency':     self.currency,
            'deadline':     self.application_deadline.isoformat() if self.application_deadline else None,
            'application_deadline': self.application_deadline.isoformat() if self.application_deadline else None,
            'application_link': self.application_link,
            'eligibility':  self.eligibility,
            'description':  self.description,
            'tags':         [t.strip() for t in (self.tags or '').split(',') if t.strip()],
            'country':      self.country,
            'type':         self.opp_type,
            'opp_type':     self.opp_type,
            'status':       self.status,
            'is_saved':     saved,
            'created_at':   self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f'<FundingOpportunity {self.funding_id}: {self.title[:40]}>'
