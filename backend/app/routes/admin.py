"""
Admin Routes Blueprint — /api/admin/
Restricted to users with role='admin'.

GET    /api/admin/stats                 platform statistics
GET    /api/admin/users                 list all users
GET    /api/admin/users/<id>            get user detail
PUT    /api/admin/users/<id>            update user (role, active)
DELETE /api/admin/users/<id>            deactivate user

GET    /api/admin/funding               list all funding (all statuses)
POST   /api/admin/funding               create funding opportunity
PUT    /api/admin/funding/<id>          update funding opportunity
DELETE /api/admin/funding/<id>          delete funding opportunity

GET    /api/admin/proposals             list all proposals
PUT    /api/admin/proposals/<id>/status update proposal status
"""
from flask import Blueprint, request
from sqlalchemy import func
from app import db
from app.models.user     import User
from app.models.funding  import FundingOpportunity
from app.models.proposal import Proposal
from app.models.saved    import SavedFunding
from app.utils.jwt_helper   import login_required, roles_required
from app.utils.validators   import sanitise_string, sanitise_float, sanitise_int
from app.utils.responses    import ok, created, no_content, error, paginated
from datetime import date

admin_bp = Blueprint('admin', __name__)


# ─── Helpers ─────────────────────────────────────────────────

def _parse_date(val):
    if not val:
        return None
    try:
        return date.fromisoformat(str(val))
    except ValueError:
        return None


# ─── Platform Stats ───────────────────────────────────────────

@admin_bp.route('/stats', methods=['GET'])
@login_required
@roles_required('admin')
def platform_stats():
    total_users     = User.query.filter_by(is_active=True).count()
    total_funding   = FundingOpportunity.query.count()
    open_funding    = FundingOpportunity.query.filter_by(status='open').count()
    total_proposals = Proposal.query.count()

    proposal_by_status = dict(
        db.session.query(Proposal.proposal_status, func.count(Proposal.proposal_id))
        .group_by(Proposal.proposal_status).all()
    )
    users_by_role = dict(
        db.session.query(User.role, func.count(User.user_id))
        .filter_by(is_active=True)
        .group_by(User.role).all()
    )

    return ok({
        'users': {
            'total':     total_users,
            'by_role':   users_by_role,
        },
        'funding': {
            'total':     total_funding,
            'open':      open_funding,
            'closed':    FundingOpportunity.query.filter_by(status='closed').count(),
            'closing_soon': FundingOpportunity.query.filter_by(status='closing-soon').count(),
        },
        'proposals': {
            'total':     total_proposals,
            'by_status': proposal_by_status,
        },
        'saves': {
            'total':     SavedFunding.query.count(),
        }
    })


# ─── User Management ──────────────────────────────────────────

@admin_bp.route('/users', methods=['GET'])
@login_required
@roles_required('admin')
def list_users():
    page      = sanitise_int(request.args.get('page', 1))
    per_page  = min(sanitise_int(request.args.get('per_page', 20), minimum=1), 100)
    q         = (request.args.get('q') or '').strip()
    role      = (request.args.get('role') or '').strip()

    query = User.query
    if q:
        like = f'%{q}%'
        query = query.filter(
            (User.full_name.ilike(like)) |
            (User.email.ilike(like)) |
            (User.institution.ilike(like))
        )
    if role:
        query = query.filter_by(role=role)

    query = query.order_by(User.created_at.desc())
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([u.to_dict(include_private=True) for u in items], total, page, per_page)


@admin_bp.route('/users/<int:uid>', methods=['GET'])
@login_required
@roles_required('admin')
def get_user(uid: int):
    u = db.session.get(User, uid)
    if not u:
        return error('User not found.', 404)
    return ok(u.to_dict(include_private=True))


@admin_bp.route('/users/<int:uid>', methods=['PUT'])
@login_required
@roles_required('admin')
def update_user(uid: int):
    u = db.session.get(User, uid)
    if not u:
        return error('User not found.', 404)

    data = request.get_json(silent=True) or {}
    if 'role' in data:
        from app.utils.validators import validate_role
        role = sanitise_string(data['role']).lower()
        if not validate_role(role):
            return error('Invalid role.', 400)
        u.role = role
    if 'is_active' in data:
        u.is_active = bool(data['is_active'])
    if 'full_name' in data:
        u.full_name = sanitise_string(data['full_name'], 150)
    if 'institution' in data:
        u.institution = sanitise_string(data['institution'], 200) or None
    if 'research_domain' in data:
        u.research_domain = sanitise_string(data['research_domain'], 100) or None

    db.session.commit()
    return ok(u.to_dict(include_private=True), 'User updated.')


@admin_bp.route('/users/<int:uid>', methods=['DELETE'])
@login_required
@roles_required('admin')
def deactivate_user(uid: int):
    u = db.session.get(User, uid)
    if not u:
        return error('User not found.', 404)
    if u.role == 'admin':
        return error('Cannot deactivate an admin account.', 403)
    u.is_active = False
    db.session.commit()
    return ok(message='User deactivated.')


# ─── Funding Management ───────────────────────────────────────

@admin_bp.route('/funding', methods=['GET'])
@login_required
@roles_required('admin')
def list_all_funding():
    page     = sanitise_int(request.args.get('page', 1))
    per_page = min(sanitise_int(request.args.get('per_page', 20), minimum=1), 100)
    q        = (request.args.get('q') or '').strip()
    status   = (request.args.get('status') or '').strip()

    query = FundingOpportunity.query
    if q:
        like = f'%{q}%'
        query = query.filter(
            (FundingOpportunity.title.ilike(like)) |
            (FundingOpportunity.organization.ilike(like))
        )
    if status:
        query = query.filter_by(status=status)

    query = query.order_by(FundingOpportunity.created_at.desc())
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([o.to_dict() for o in items], total, page, per_page)


@admin_bp.route('/funding', methods=['POST'])
@login_required
@roles_required('admin')
def create_funding():
    data = request.get_json(silent=True) or {}
    if not data.get('title') or not data.get('organization') or not data.get('research_domain'):
        return error('title, organization, and research_domain are required.', 400)

    opp = FundingOpportunity(
        title                = sanitise_string(data['title'], 300),
        organization         = sanitise_string(data['organization'], 200),
        description          = sanitise_string(data.get('description', ''), 5000) or None,
        research_domain      = sanitise_string(data['research_domain'], 100),
        funding_amount       = sanitise_float(data.get('funding_amount', 0)),
        currency             = sanitise_string(data.get('currency', 'USD'), 10),
        eligibility          = sanitise_string(data.get('eligibility', ''), 1000) or None,
        application_deadline = _parse_date(data.get('application_deadline')),
        application_link     = sanitise_string(data.get('application_link', ''), 500) or None,
        country              = sanitise_string(data.get('country', ''), 100) or None,
        opp_type             = sanitise_string(data.get('opp_type', ''), 100) or None,
        tags                 = sanitise_string(data.get('tags', ''), 500) or None,
        status               = data.get('status', 'open') if data.get('status') in ('open','closed','closing-soon') else 'open',
    )
    db.session.add(opp)
    db.session.commit()
    return created(opp.to_dict(), 'Funding opportunity created.')


@admin_bp.route('/funding/<int:oid>', methods=['PUT'])
@login_required
@roles_required('admin')
def update_funding(oid: int):
    opp = db.session.get(FundingOpportunity, oid)
    if not opp:
        return error('Funding opportunity not found.', 404)

    data = request.get_json(silent=True) or {}
    if 'title'                in data: opp.title                = sanitise_string(data['title'], 300)
    if 'organization'         in data: opp.organization         = sanitise_string(data['organization'], 200)
    if 'description'          in data: opp.description          = sanitise_string(data['description'], 5000) or None
    if 'research_domain'      in data: opp.research_domain      = sanitise_string(data['research_domain'], 100)
    if 'funding_amount'       in data: opp.funding_amount       = sanitise_float(data['funding_amount'])
    if 'currency'             in data: opp.currency             = sanitise_string(data['currency'], 10)
    if 'eligibility'          in data: opp.eligibility          = sanitise_string(data['eligibility'], 1000) or None
    if 'application_deadline' in data: opp.application_deadline = _parse_date(data['application_deadline'])
    if 'application_link'     in data: opp.application_link     = sanitise_string(data['application_link'], 500) or None
    if 'country'              in data: opp.country              = sanitise_string(data['country'], 100) or None
    if 'opp_type'             in data: opp.opp_type             = sanitise_string(data['opp_type'], 100) or None
    if 'tags'                 in data: opp.tags                 = sanitise_string(data['tags'], 500) or None
    if 'status'               in data:
        s = data['status']
        if s in ('open', 'closed', 'closing-soon'):
            opp.status = s

    db.session.commit()
    return ok(opp.to_dict(), 'Funding opportunity updated.')


@admin_bp.route('/funding/<int:oid>', methods=['DELETE'])
@login_required
@roles_required('admin')
def delete_funding(oid: int):
    opp = db.session.get(FundingOpportunity, oid)
    if not opp:
        return error('Funding opportunity not found.', 404)
    db.session.delete(opp)
    db.session.commit()
    return no_content()


# ─── Proposal Management ──────────────────────────────────────

@admin_bp.route('/proposals', methods=['GET'])
@login_required
@roles_required('admin')
def list_all_proposals():
    page     = sanitise_int(request.args.get('page', 1))
    per_page = min(sanitise_int(request.args.get('per_page', 20), minimum=1), 100)
    status   = (request.args.get('status') or '').strip()

    query = Proposal.query
    if status:
        query = query.filter_by(proposal_status=status)
    query = query.order_by(Proposal.created_at.desc())

    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([p.to_dict() for p in items], total, page, per_page)


@admin_bp.route('/proposals/<int:pid>/status', methods=['PUT'])
@login_required
@roles_required('admin')
def update_proposal_status(pid: int):
    p = db.session.get(Proposal, pid)
    if not p:
        return error('Proposal not found.', 404)

    data   = request.get_json(silent=True) or {}
    status = data.get('status', '').strip()
    valid  = {'draft', 'submitted', 'under_review', 'approved', 'rejected'}
    if status not in valid:
        return error(f'Invalid status. Must be one of: {", ".join(valid)}', 400)

    old_status         = p.proposal_status
    p.proposal_status  = status

    # Create a notification for the user
    if old_status != status:
        from app.routes.notifications import create_notification
        icons = {'approved': '✅', 'rejected': '❌', 'under_review': '🔍'}
        icon  = icons.get(status, '📄')
        create_notification(
            user_id=p.user_id,
            message=f'{icon} Your proposal "{p.research_title[:60]}" status changed to: {status.replace("_"," ").title()}',
            notification_type='proposal_status',
            link='proposal.html',
        )

    db.session.commit()
    return ok(p.to_dict(), f'Proposal status updated to {status}.')
