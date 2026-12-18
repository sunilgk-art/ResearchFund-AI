"""
Funding Opportunity routes — MySQL edition
GET    /api/funding/              list + search + filter
GET    /api/funding/domains       distinct domain list
GET    /api/funding/saved         current user's saved list
GET    /api/funding/<id>          detail
POST   /api/funding/<id>/save     save (toggle)
DELETE /api/funding/<id>/save     unsave
"""
from flask import Blueprint, request
from sqlalchemy import or_
from app import db
from app.models.funding import FundingOpportunity
from app.models.saved   import SavedFunding
from app.utils.jwt_helper  import login_required
from app.utils.validators  import sanitise_int
from app.utils.responses   import ok, error, paginated

funding_bp = Blueprint('funding', __name__)


def _saved_ids_for_user(user_id: int) -> set:
    rows = SavedFunding.query.filter_by(user_id=user_id).all()
    return {r.funding_id for r in rows}


# ── GET /api/funding/ ─────────────────────────────────────────
@funding_bp.route('/', methods=['GET'])
def list_opportunities():
    q         = request.args.get('q',          '').strip()
    domain    = request.args.get('domain',     '').strip()
    country   = request.args.get('country',    '').strip()
    opp_type  = request.args.get('type',       '').strip()
    eligibility = request.args.get('eligibility', '').strip()
    amount_min = request.args.get('amount_min', type=float)
    amount_max = request.args.get('amount_max', type=float)
    sort      = request.args.get('sort',       'deadline_asc')
    page      = sanitise_int(request.args.get('page',  1))
    per_page  = min(sanitise_int(request.args.get('per_page', 12), minimum=1), 50)

    query = FundingOpportunity.query

    if q:
        like = f'%{q}%'
        query = query.filter(or_(
            FundingOpportunity.title.ilike(like),
            FundingOpportunity.organization.ilike(like),
            FundingOpportunity.description.ilike(like),
            FundingOpportunity.tags.ilike(like),
        ))
    if domain:
        query = query.filter(FundingOpportunity.research_domain.ilike(f'%{domain}%'))
    if country:
        query = query.filter(FundingOpportunity.country.ilike(f'%{country}%'))
    if opp_type:
        query = query.filter(FundingOpportunity.opp_type == opp_type)
    if eligibility:
        query = query.filter(FundingOpportunity.eligibility.ilike(f'%{eligibility}%'))
    if amount_min is not None:
        query = query.filter(FundingOpportunity.funding_amount >= amount_min)
    if amount_max is not None:
        query = query.filter(FundingOpportunity.funding_amount <= amount_max)

    sort_map = {
        'deadline_asc':  FundingOpportunity.application_deadline.asc(),
        'deadline_desc': FundingOpportunity.application_deadline.desc(),
        'amount_asc':    FundingOpportunity.funding_amount.asc(),
        'amount_desc':   FundingOpportunity.funding_amount.desc(),
        'title_asc':     FundingOpportunity.title.asc(),
    }
    query = query.order_by(sort_map.get(sort, FundingOpportunity.application_deadline.asc()))

    total  = query.count()
    items  = query.offset((page - 1) * per_page).limit(per_page).all()

    # Determine saved IDs if authenticated
    saved_ids = set()
    token_header = request.headers.get('Authorization', '')
    if token_header.startswith('Bearer '):
        from app.utils.jwt_helper import decode_token
        try:
            payload   = decode_token(token_header[7:])
            saved_ids = _saved_ids_for_user(payload['sub'])
        except Exception:
            pass

    return paginated(
        [o.to_dict(saved=o.funding_id in saved_ids) for o in items],
        total, page, per_page
    )


# ── GET /api/funding/domains ──────────────────────────────────
@funding_bp.route('/domains', methods=['GET'])
def get_domains():
    rows = db.session.query(FundingOpportunity.research_domain).distinct().all()
    return ok([r[0] for r in rows if r[0]])


# ── GET /api/funding/saved ────────────────────────────────────
@funding_bp.route('/saved', methods=['GET'])
@login_required
def get_saved():
    user     = request.current_user
    page     = sanitise_int(request.args.get('page',  1))
    per_page = min(sanitise_int(request.args.get('per_page', 12), minimum=1), 50)

    saved_rows = (SavedFunding.query
                  .filter_by(user_id=user.user_id)
                  .order_by(SavedFunding.saved_at.desc())
                  .all())

    ids       = [s.funding_id for s in saved_rows]
    total     = len(ids)
    page_ids  = ids[(page - 1) * per_page : page * per_page]

    opps      = FundingOpportunity.query.filter(FundingOpportunity.funding_id.in_(page_ids)).all()
    opps_dict = {o.funding_id: o for o in opps}
    items     = [opps_dict[i].to_dict(saved=True) for i in page_ids if i in opps_dict]

    return paginated(items, total, page, per_page)


# ── GET /api/funding/<id> ─────────────────────────────────────
@funding_bp.route('/<int:opp_id>', methods=['GET'])
def get_opportunity(opp_id: int):
    opp = db.session.get(FundingOpportunity, opp_id)
    if not opp:
        return error('Funding opportunity not found.', 404)
    saved = False
    token_header = request.headers.get('Authorization', '')
    if token_header.startswith('Bearer '):
        from app.utils.jwt_helper import decode_token
        try:
            payload = decode_token(token_header[7:])
            saved   = opp.funding_id in _saved_ids_for_user(payload['sub'])
        except Exception:
            pass
    return ok(opp.to_dict(saved=saved))


# ── POST /api/funding/<id>/save ───────────────────────────────
@funding_bp.route('/<int:opp_id>/save', methods=['POST'])
@login_required
def save_opportunity(opp_id: int):
    user = request.current_user
    opp  = db.session.get(FundingOpportunity, opp_id)
    if not opp:
        return error('Funding opportunity not found.', 404)

    existing = SavedFunding.query.filter_by(
        user_id=user.user_id, funding_id=opp_id).first()
    if existing:
        return error('Opportunity already saved.', 409)

    db.session.add(SavedFunding(user_id=user.user_id, funding_id=opp_id))
    db.session.commit()
    return ok({'saved': True}, 'Opportunity saved.')


# ── DELETE /api/funding/<id>/save ─────────────────────────────
@funding_bp.route('/<int:opp_id>/save', methods=['DELETE'])
@login_required
def unsave_opportunity(opp_id: int):
    user = request.current_user
    row  = SavedFunding.query.filter_by(
        user_id=user.user_id, funding_id=opp_id).first()
    if not row:
        return error('Opportunity not in your saved list.', 404)
    db.session.delete(row)
    db.session.commit()
    return ok({'saved': False}, 'Removed from saved.')
