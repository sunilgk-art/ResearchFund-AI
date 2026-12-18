"""
Publication routes — /api/publications/
GET    /api/publications/        list current user's publications
POST   /api/publications/        create a publication
PUT    /api/publications/<id>    update a publication
DELETE /api/publications/<id>    delete a publication
"""
from flask import Blueprint, request
from sqlalchemy import or_
from app import db
from app.models.publication import Publication
from app.utils.jwt_helper  import login_required
from app.utils.validators  import sanitise_string, sanitise_int
from app.utils.responses   import ok, created, no_content, error

publications_bp = Blueprint('publications', __name__)

VALID_TYPES = {
    'Journal Article',
    'Conference Paper',
    'Book Chapter',
    'Preprint',
    'Patent',
    'Thesis',
    'Other',
}


def _apply_fields(pub: Publication, data: dict) -> None:
    if 'title' in data:
        pub.title = sanitise_string(data['title'], 300)
    if 'authors' in data:
        pub.authors = sanitise_string(data['authors'], 500) or None
    if 'venue' in data:
        pub.venue = sanitise_string(data['venue'], 250) or None
    if 'publication_year' in data:
        yr = data['publication_year']
        pub.publication_year = sanitise_int(yr, minimum=1900) if yr not in (None, '') else None
    if 'publication_type' in data:
        ptype = sanitise_string(data['publication_type'], 60)
        pub.publication_type = ptype if ptype in VALID_TYPES else 'Journal Article'
    if 'doi' in data:
        pub.doi = sanitise_string(data['doi'], 150) or None
    if 'url' in data:
        pub.url = sanitise_string(data['url'], 500) or None
    if 'abstract' in data:
        pub.abstract = sanitise_string(data['abstract'], 4000) or None
    if 'tags' in data:
        tags = data['tags']
        if isinstance(tags, list):
            tags = ', '.join(str(t).strip() for t in tags if str(t).strip())
        pub.tags = sanitise_string(tags, 300) or None
    if 'citation_count' in data:
        c = data['citation_count']
        pub.citation_count = sanitise_int(c, minimum=0) if c not in (None, '') else 0


@publications_bp.route('/', methods=['GET'])
@login_required
def list_publications():
    user = request.current_user
    q = (request.args.get('q') or '').strip()
    pub_type = (request.args.get('type') or '').strip()

    query = Publication.query.filter_by(user_id=user.user_id)
    if q:
        like = f'%{q}%'
        query = query.filter(
            or_(
                Publication.title.ilike(like),
                Publication.authors.ilike(like),
                Publication.venue.ilike(like),
                Publication.tags.ilike(like),
                Publication.doi.ilike(like),
            )
        )
    if pub_type:
        query = query.filter_by(publication_type=pub_type)

    items = query.order_by(
        Publication.publication_year.desc(),
        Publication.created_at.desc(),
    ).all()
    return ok([p.to_dict() for p in items])


@publications_bp.route('/', methods=['POST'])
@login_required
def create_publication():
    user = request.current_user
    data = request.get_json(silent=True) or {}

    title = sanitise_string(data.get('title', ''), 300)
    if not title:
        return error('Publication title is required.', 400)

    pub = Publication(user_id=user.user_id, title=title)
    _apply_fields(pub, data)
    db.session.add(pub)
    db.session.commit()
    return created(pub.to_dict(), 'Publication added.')


@publications_bp.route('/<int:pub_id>', methods=['PUT'])
@login_required
def update_publication(pub_id: int):
    user = request.current_user
    pub = db.session.get(Publication, pub_id)
    if not pub:
        return error('Publication not found.', 404)
    if pub.user_id != user.user_id:
        return error('You do not have permission to edit this publication.', 403)

    data = request.get_json(silent=True) or {}
    if 'title' in data and not sanitise_string(data['title'], 300):
        return error('Publication title cannot be empty.', 400)

    _apply_fields(pub, data)
    db.session.commit()
    return ok(pub.to_dict(), 'Publication updated.')


@publications_bp.route('/<int:pub_id>', methods=['DELETE'])
@login_required
def delete_publication(pub_id: int):
    user = request.current_user
    pub = db.session.get(Publication, pub_id)
    if not pub:
        return error('Publication not found.', 404)
    if pub.user_id != user.user_id:
        return error('You do not have permission to delete this publication.', 403)

    db.session.delete(pub)
    db.session.commit()
    return no_content()
