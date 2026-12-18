"""
Proposal model  ·  MySQL table: research_proposals
Columns match schema.sql exactly (proposal_id, research_title, estimated_budget,
generated_content, proposal_status, …).
"""
from datetime import datetime
from app import db


class Proposal(db.Model):
    __tablename__ = 'research_proposals'

    # ── Primary key ───────────────────────────────────────────
    proposal_id          = db.Column('proposal_id',          db.Integer,       primary_key=True, autoincrement=True)

    # ── Foreign keys ──────────────────────────────────────────
    user_id              = db.Column('user_id',              db.Integer,
                                     db.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False, index=True)
    funding_id           = db.Column('funding_id',           db.Integer,
                                     db.ForeignKey('funding_opportunities.funding_id', ondelete='SET NULL'),
                                     nullable=True)

    # ── Research content ──────────────────────────────────────
    research_title       = db.Column('research_title',       db.String(300),   nullable=False)
    research_domain      = db.Column('research_domain',      db.String(100),   nullable=True)
    pi_name              = db.Column('pi_name',              db.String(150),   nullable=True)
    institution          = db.Column('institution',          db.String(200),   nullable=True)
    problem_statement    = db.Column('problem_statement',    db.Text,          nullable=True)
    objectives           = db.Column('objectives',           db.Text,          nullable=True)
    research_questions   = db.Column('research_questions',   db.Text,          nullable=True)
    methodology          = db.Column('methodology',          db.Text,          nullable=True)
    expected_outcomes    = db.Column('expected_outcomes',    db.Text,          nullable=True)
    literature_review    = db.Column('literature_review',    db.Text,          nullable=True)

    # ── Budget ────────────────────────────────────────────────
    estimated_budget     = db.Column('estimated_budget',     db.Numeric(18,2), nullable=True)
    currency             = db.Column('currency',             db.String(10),    nullable=True, default='USD')
    budget_breakdown     = db.Column('budget_breakdown',     db.JSON,          nullable=True)
    budget_justification = db.Column('budget_justification', db.Text,          nullable=True)

    # ── Timeline ──────────────────────────────────────────────
    start_date           = db.Column('start_date',           db.Date,          nullable=True)
    end_date             = db.Column('end_date',             db.Date,          nullable=True)

    # ── Misc ──────────────────────────────────────────────────
    notes                = db.Column('notes',                db.Text,          nullable=True)
    generated_content    = db.Column('generated_content',    db.Text,          nullable=True)

    # ── Status & scoring ──────────────────────────────────────
    proposal_status      = db.Column('proposal_status',
                                     db.Enum('draft','submitted','under_review','approved','rejected'),
                                     nullable=False, default='draft')
    ai_score             = db.Column('ai_score',             db.SmallInteger,  nullable=True)

    # ── Timestamps ────────────────────────────────────────────
    created_at           = db.Column('created_at',           db.DateTime,      nullable=False, default=datetime.utcnow)
    updated_at           = db.Column('updated_at',           db.DateTime,      nullable=False,
                                     default=datetime.utcnow, onupdate=datetime.utcnow)
    submitted_at         = db.Column('submitted_at',         db.DateTime,      nullable=True)

    # ── Relationships ─────────────────────────────────────────
    author      = db.relationship('User',              back_populates='proposals')
    opportunity = db.relationship('FundingOpportunity', back_populates='proposals')

    # ── Property aliases (keep routes unchanged) ──────────────
    @property
    def id(self):
        return self.proposal_id

    @property
    def title(self):
        return self.research_title

    @property
    def domain(self):
        return self.research_domain

    @property
    def status(self):
        return self.proposal_status

    @property
    def budget_total(self):
        return float(self.estimated_budget) if self.estimated_budget is not None else None

    @property
    def generated_text(self):
        return self.generated_content

    @generated_text.setter
    def generated_text(self, value):
        self.generated_content = value

    # ── Serialisation ─────────────────────────────────────────
    def to_dict(self, full: bool = False) -> dict:
        data = {
            'id':            self.proposal_id,
            'proposal_id':   self.proposal_id,
            'title':         self.research_title,
            'research_title':self.research_title,
            'domain':        self.research_domain,
            'research_domain': self.research_domain,
            'pi_name':       self.pi_name,
            'institution':   self.institution,
            'status':        self.proposal_status,
            'proposal_status': self.proposal_status,
            'ai_score':      self.ai_score,
            'budget_total':  float(self.estimated_budget) if self.estimated_budget else None,
            'estimated_budget': float(self.estimated_budget) if self.estimated_budget else None,
            'currency':      self.currency,
            'funding_id':    self.funding_id,
            'created_at':    self.created_at.isoformat()   if self.created_at   else None,
            'updated_at':    self.updated_at.isoformat()   if self.updated_at   else None,
            'submitted_at':  self.submitted_at.isoformat() if self.submitted_at else None,
        }
        if self.opportunity:
            data['funding_title'] = self.opportunity.title
        if full:
            data.update({
                'problem_statement':    self.problem_statement,
                'objectives':           self.objectives,
                'research_questions':   self.research_questions,
                'methodology':          self.methodology,
                'expected_outcomes':    self.expected_outcomes,
                'literature_review':    self.literature_review,
                'budget_breakdown':     self.budget_breakdown,
                'budget_justification': self.budget_justification,
                'start_date': self.start_date.isoformat() if self.start_date else None,
                'end_date':   self.end_date.isoformat()   if self.end_date   else None,
                'notes':      self.notes,
                'generated_content': self.generated_content,
                'generated_text':    self.generated_content,
            })
        return data

    def __repr__(self) -> str:
        return f'<Proposal {self.proposal_id}: {self.research_title[:40]}>'
