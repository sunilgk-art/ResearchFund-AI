"""
Dashboard routes — MySQL edition
GET /api/dashboard/stats
GET /api/dashboard/recommended
GET /api/dashboard/upcoming-deadlines
GET /api/dashboard/activity
POST /api/dashboard/check-deadlines   (auto-generate deadline notifications)
"""
from datetime import date, datetime, timedelta
from flask import Blueprint, request
from sqlalchemy import func
from app import db
from app.models.funding      import FundingOpportunity
from app.models.proposal     import Proposal
from app.models.saved        import SavedFunding
from app.models.notification import Notification
from app.utils.jwt_helper    import login_required
from app.utils.responses     import ok

dashboard_bp = Blueprint('dashboard', __name__)


# ── GET /api/dashboard/stats ──────────────────────────────────
@dashboard_bp.route('/stats', methods=['GET'])
@login_required
def stats():
    user = request.current_user

    total_opp   = FundingOpportunity.query.count()
    saved_count = SavedFunding.query.filter_by(user_id=user.user_id).count()

    proposal_counts = (
        db.session.query(Proposal.proposal_status, func.count(Proposal.proposal_id))
        .filter_by(user_id=user.user_id)
        .group_by(Proposal.proposal_status)
        .all()
    )
    proposal_stats = {row[0]: row[1] for row in proposal_counts}

    today = date.today()
    upcoming_count = (FundingOpportunity.query
                      .filter(FundingOpportunity.application_deadline >= today,
                              FundingOpportunity.application_deadline <= today + timedelta(days=30))
                      .count())

    return ok({
        'total_opportunities':  total_opp,
        'saved_opportunities':  saved_count,
        'upcoming_deadlines':   upcoming_count,
        'proposals': {
            'total':        sum(proposal_stats.values()),
            'draft':        proposal_stats.get('draft', 0),
            'submitted':    proposal_stats.get('submitted', 0),
            'approved':     proposal_stats.get('approved', 0),
            'rejected':     proposal_stats.get('rejected', 0),
            'under_review': proposal_stats.get('under_review', 0),
        },
    })


# ── GET /api/dashboard/recommended ───────────────────────────
@dashboard_bp.route('/recommended', methods=['GET'])
@login_required
def recommended():
    user  = request.current_user
    limit = min(int(request.args.get('limit', 6)), 20)

    base_query = FundingOpportunity.query.filter_by(status='open')

    if user.research_domain:
        domain_matches = (base_query
                          .filter(FundingOpportunity.research_domain.ilike(
                              f'%{user.research_domain.split()[0]}%'))
                          .order_by(FundingOpportunity.application_deadline.asc())
                          .limit(limit)
                          .all())
        if len(domain_matches) >= limit:
            return ok([o.to_dict() for o in domain_matches])
        ids  = [o.funding_id for o in domain_matches]
        rest = (base_query
                .filter(~FundingOpportunity.funding_id.in_(ids))
                .order_by(FundingOpportunity.application_deadline.asc())
                .limit(limit - len(domain_matches))
                .all())
        items = domain_matches + rest
    else:
        items = (base_query
                 .order_by(FundingOpportunity.application_deadline.asc())
                 .limit(limit)
                 .all())

    return ok([o.to_dict() for o in items])


# ── GET /api/dashboard/upcoming-deadlines ────────────────────
@dashboard_bp.route('/upcoming-deadlines', methods=['GET'])
@login_required
def upcoming_deadlines():
    limit  = min(int(request.args.get('limit', 5)), 20)
    today  = date.today()
    cutoff = today + timedelta(days=90)

    items = (FundingOpportunity.query
             .filter(FundingOpportunity.application_deadline >= today,
                     FundingOpportunity.application_deadline <= cutoff)
             .order_by(FundingOpportunity.application_deadline.asc())
             .limit(limit)
             .all())

    return ok([{
        'id':           o.funding_id,
        'title':        o.title,
        'organization': o.organization,
        'deadline':     o.application_deadline.isoformat() if o.application_deadline else None,
        'days_left':    (o.application_deadline - today).days if o.application_deadline else None,
    } for o in items])


# ── GET /api/dashboard/activity ──────────────────────────────
@dashboard_bp.route('/activity', methods=['GET'])
@login_required
def activity():
    user  = request.current_user
    limit = min(int(request.args.get('limit', 10)), 50)

    recent_proposals = (Proposal.query
                        .filter_by(user_id=user.user_id)
                        .order_by(Proposal.updated_at.desc())
                        .limit(limit // 2 + 1)
                        .all())

    recent_saves = (SavedFunding.query
                    .filter_by(user_id=user.user_id)
                    .order_by(SavedFunding.saved_at.desc())
                    .limit(limit // 2 + 1)
                    .all())

    feed = []
    for p in recent_proposals:
        icon = {'draft':'✏️','submitted':'📤','approved':'✅','rejected':'❌'}.get(p.proposal_status, '📄')
        feed.append({
            'type': 'proposal',
            'icon': icon,
            'text': f'Proposal <b>{p.research_title}</b> is <i>{p.proposal_status}</i>',
            'time': p.updated_at.isoformat() if p.updated_at else None,
        })
    for s in recent_saves:
        feed.append({
            'type': 'save',
            'icon': '🔖',
            'text': f'You saved <b>{s.opportunity.title}</b>',
            'time': s.saved_at.isoformat() if s.saved_at else None,
        })

    feed.sort(key=lambda x: x['time'] or '', reverse=True)
    return ok(feed[:limit])


# ── POST /api/dashboard/check-deadlines ──────────────────────
@dashboard_bp.route('/check-deadlines', methods=['POST'])
@login_required
def check_deadlines():
    """
    Called by the frontend on each dashboard load.
    Creates deadline notifications for the user's saved opportunities
    that are due in 7 days or 1 day — only if not already notified today.
    """
    user  = request.current_user
    today = date.today()

    # Get user's saved opportunities with upcoming deadlines
    saved_rows = SavedFunding.query.filter_by(user_id=user.user_id).all()
    if not saved_rows:
        return ok({'created': 0})

    opp_ids = [s.funding_id for s in saved_rows]
    upcoming = (FundingOpportunity.query
                .filter(FundingOpportunity.funding_id.in_(opp_ids))
                .filter(FundingOpportunity.application_deadline >= today)
                .filter(FundingOpportunity.application_deadline <= today + timedelta(days=8))
                .all())

    created_count = 0
    for opp in upcoming:
        days_left = (opp.application_deadline - today).days
        if days_left not in (1, 7):
            continue

        # Avoid duplicate notifications (check if one was sent today)
        already = Notification.query.filter(
            Notification.user_id == user.user_id,
            Notification.notification_type == 'deadline',
            Notification.message.like(f'%{opp.title[:30]}%'),
            func.date(Notification.created_at) == today,
        ).first()
        if already:
            continue

        label = 'Tomorrow' if days_left == 1 else f'{days_left} days'
        notif = Notification(
            user_id=user.user_id,
            message=f'⏰ Deadline {label}: "{opp.title[:60]}" — {opp.application_deadline.isoformat()}',
            notification_type='deadline',
            link=f'opportunities.html',
        )
        db.session.add(notif)
        created_count += 1

    if created_count:
        db.session.commit()

    return ok({'created': created_count})
