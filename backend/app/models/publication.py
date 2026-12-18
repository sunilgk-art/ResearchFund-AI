"""
Publication model  ·  MySQL / SQLite table: publications
Stores academic publications authored by platform users.
"""
from datetime import datetime
from app import db


class Publication(db.Model):
    __tablename__ = 'publications'

    publication_id   = db.Column('publication_id',   db.Integer,     primary_key=True, autoincrement=True)
    user_id          = db.Column('user_id',          db.Integer,
                                 db.ForeignKey('users.user_id', ondelete='CASCADE'),
                                 nullable=False, index=True)
    title            = db.Column('title',            db.String(300), nullable=False)
    authors          = db.Column('authors',          db.String(500), nullable=True)
    venue            = db.Column('venue',            db.String(250), nullable=True)
    publication_year = db.Column('publication_year', db.Integer,     nullable=True)
    publication_type = db.Column('publication_type', db.String(60),  nullable=False, default='Journal Article')
    doi              = db.Column('doi',              db.String(150), nullable=True)
    url              = db.Column('url',              db.String(500), nullable=True)
    abstract         = db.Column('abstract',         db.Text,        nullable=True)
    tags             = db.Column('tags',             db.String(300), nullable=True)
    citation_count   = db.Column('citation_count',   db.Integer,     nullable=False, default=0)
    created_at       = db.Column('created_at',       db.DateTime,    nullable=False, default=datetime.utcnow)
    updated_at       = db.Column('updated_at',       db.DateTime,    nullable=False,
                                 default=datetime.utcnow, onupdate=datetime.utcnow)

    author = db.relationship('User', back_populates='publications')

    def to_dict(self) -> dict:
        return {
            'id':               self.publication_id,
            'publication_id':   self.publication_id,
            'user_id':          self.user_id,
            'title':            self.title,
            'authors':          self.authors,
            'venue':            self.venue,
            'publication_year': self.publication_year,
            'publication_type': self.publication_type,
            'doi':              self.doi,
            'url':              self.url,
            'abstract':         self.abstract,
            'tags':             [t.strip() for t in (self.tags or '').split(',') if t.strip()],
            'citation_count':   self.citation_count or 0,
            'created_at':       self.created_at.isoformat() if self.created_at else None,
            'updated_at':       self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f'<Publication {self.publication_id}: {self.title[:40]}>'
