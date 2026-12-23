"""
Proposal routes — MySQL edition
GET    /api/proposals/              list user's proposals
POST   /api/proposals/              create new proposal
GET    /api/proposals/<id>          get single proposal (full)
PUT    /api/proposals/<id>          update proposal
DELETE /api/proposals/<id>          delete proposal
POST   /api/proposals/<id>/submit   change status to submitted
POST   /api/proposals/<id>/generate generate AI proposal text
"""
import json
from datetime import datetime, date
from flask import Blueprint, request
from app import db
from app.models.proposal import Proposal
from app.models.funding  import FundingOpportunity
from app.utils.jwt_helper  import login_required
from app.utils.validators  import (required_fields, sanitise_string,
                                   sanitise_float, sanitise_int,
                                   validate_date, VALID_STATUSES)
from app.utils.responses   import ok, created, no_content, error, paginated
from app.services.ai_service import generate_proposal_meta, generate_proposal_text, compute_ai_score

proposals_bp = Blueprint('proposals', __name__)


def _parse_date(val):
    if not val:
        return None
    try:
        return date.fromisoformat(str(val))
    except ValueError:
        return None


# ── GET /api/proposals/ ───────────────────────────────────────
@proposals_bp.route('/', methods=['GET'])
@login_required
def list_proposals():
    user     = request.current_user
    status   = request.args.get('status', '').strip()
    page     = sanitise_int(request.args.get('page',  1))
    per_page = min(sanitise_int(request.args.get('per_page', 10), minimum=1), 50)

    query = Proposal.query.filter_by(user_id=user.user_id)
    if status and status in VALID_STATUSES:
        query = query.filter(Proposal.proposal_status == status)
    query = query.order_by(Proposal.updated_at.desc())

    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([p.to_dict() for p in items], total, page, per_page)


# ── POST /api/proposals/ ──────────────────────────────────────
@proposals_bp.route('/', methods=['POST'])
@login_required
def create_proposal():
    user = request.current_user
    data = request.get_json(silent=True) or {}

    missing = required_fields(data, ['title'])
    if missing:
        return error('Proposal title is required.', 400)

    proposal = _build_proposal(data, user)
    proposal.ai_score = compute_ai_score(proposal)

    db.session.add(proposal)
    db.session.commit()
    return created(proposal.to_dict(full=True), 'Proposal created.')


# ── GET /api/proposals/<id> ───────────────────────────────────
@proposals_bp.route('/<int:pid>', methods=['GET'])
@login_required
def get_proposal(pid: int):
    proposal = _get_owned_proposal(pid)
    if isinstance(proposal, tuple):
        return proposal
    return ok(proposal.to_dict(full=True))


# ── PUT /api/proposals/<id> ───────────────────────────────────
@proposals_bp.route('/<int:pid>', methods=['PUT'])
@login_required
def update_proposal(pid: int):
    proposal = _get_owned_proposal(pid)
    if isinstance(proposal, tuple):
        return proposal
    if proposal.proposal_status in ('submitted', 'approved'):
        return error('Submitted or approved proposals cannot be edited.', 403)

    data = request.get_json(silent=True) or {}
    _apply_proposal_fields(data, proposal)
    proposal.ai_score = compute_ai_score(proposal)

    db.session.commit()
    return ok(proposal.to_dict(full=True), 'Proposal updated.')


# ── DELETE /api/proposals/<id> ────────────────────────────────
@proposals_bp.route('/<int:pid>', methods=['DELETE'])
@login_required
def delete_proposal(pid: int):
    proposal = _get_owned_proposal(pid)
    if isinstance(proposal, tuple):
        return proposal
    db.session.delete(proposal)
    db.session.commit()
    return no_content()


# ── POST /api/proposals/<id>/submit ──────────────────────────
@proposals_bp.route('/<int:pid>/submit', methods=['POST'])
@login_required
def submit_proposal(pid: int):
    proposal = _get_owned_proposal(pid)
    if isinstance(proposal, tuple):
        return proposal
    if proposal.proposal_status != 'draft':
        return error('Only draft proposals can be submitted.', 400)

    proposal.proposal_status = 'submitted'
    proposal.submitted_at    = datetime.utcnow()

    # Create submission notification
    from app.routes.notifications import create_notification
    create_notification(
        user_id=proposal.user_id,
        message=f'📤 Your proposal "{proposal.research_title[:60]}" has been submitted successfully.',
        notification_type='proposal_status',
        link='proposal.html',
    )

    db.session.commit()
    return ok(proposal.to_dict(), 'Proposal submitted successfully.')


# ── GET /api/proposals/<id>/export-text ──────────────────────
@proposals_bp.route('/<int:pid>/export-text', methods=['GET'])
@login_required
def export_proposal_text(pid: int):
    """Return the generated proposal text as a plain-text download."""
    proposal = _get_owned_proposal(pid)
    if isinstance(proposal, tuple):
        return proposal

    if not proposal.generated_content:
        # Generate on-the-fly if not yet generated
        api_key_override = (request.headers.get('X-Gemini-Api-Key') or '').strip() or None
        model_override = (request.headers.get('X-Gemini-Model') or '').strip() or None
        proposal.generated_content = generate_proposal_text(
            proposal, api_key_override=api_key_override, model_override=model_override
        )
        proposal.ai_score          = compute_ai_score(proposal)
        db.session.commit()

    from flask import Response
    filename = (proposal.research_title or 'proposal').replace(' ', '_')[:50] + '.txt'
    return Response(
        proposal.generated_content,
        mimetype='text/plain; charset=utf-8',
        headers={
            'Content-Disposition': f'attachment; filename="{filename}"',
            'X-Proposal-ID':  str(proposal.proposal_id),
            'X-AI-Score':     str(proposal.ai_score or 0),
        }
    )


# ── POST /api/proposals/<id>/generate ────────────────────────
@proposals_bp.route('/<int:pid>/generate', methods=['POST'])
@login_required
def generate_proposal(pid: int):
    proposal = _get_owned_proposal(pid)
    if isinstance(proposal, tuple):
        return proposal

    api_key_override = (request.headers.get('X-Gemini-Api-Key') or '').strip() or None
    model_override = (request.headers.get('X-Gemini-Model') or '').strip() or None
    text, used_gemini, model_used = generate_proposal_meta(
        proposal, api_key_override=api_key_override, model_override=model_override
    )
    proposal.generated_content = text
    proposal.ai_score           = compute_ai_score(proposal)
    db.session.commit()
    return ok(
        {
            'generated_text': text,
            'ai_score': proposal.ai_score,
            'used_gemini': used_gemini,
            'model': model_used,
        },
        'Proposal generated.',
    )


# ── Helpers ───────────────────────────────────────────────────
def _get_owned_proposal(pid: int):
    proposal = db.session.get(Proposal, pid)
    if not proposal:
        return error('Proposal not found.', 404)
    if proposal.user_id != request.current_user.user_id:
        return error('You do not have permission to access this proposal.', 403)
    return proposal


def _build_proposal(data: dict, user) -> Proposal:
    p = Proposal(user_id=user.user_id)
    _apply_proposal_fields(data, p)
    return p


def _apply_proposal_fields(data: dict, p: Proposal) -> None:
    # Title field — accept 'title' or 'research_title'
    title = data.get('title') or data.get('research_title', '')
    if title:
        p.research_title      = sanitise_string(title, 300)

    domain = data.get('domain') or data.get('research_domain', '')
    if domain:
        p.research_domain     = sanitise_string(domain, 100)

    if 'pi_name'              in data: p.pi_name              = sanitise_string(data['pi_name'], 150)
    if 'institution'          in data: p.institution          = sanitise_string(data['institution'], 200)
    if 'problem_statement'    in data: p.problem_statement    = sanitise_string(data['problem_statement'], 5000)
    if 'objectives'           in data: p.objectives           = sanitise_string(data['objectives'], 3000)
    if 'research_questions'   in data: p.research_questions   = sanitise_string(data['research_questions'], 2000)
    if 'methodology'          in data: p.methodology          = sanitise_string(data['methodology'], 5000)
    if 'expected_outcomes'    in data: p.expected_outcomes    = sanitise_string(data['expected_outcomes'], 3000)
    if 'literature_review'    in data: p.literature_review    = sanitise_string(data['literature_review'], 3000)
    if 'budget_justification' in data: p.budget_justification = sanitise_string(data['budget_justification'], 2000)
    if 'notes'                in data: p.notes                = sanitise_string(data['notes'], 2000)

    gen_text = data.get('generated_content') if 'generated_content' in data else data.get('generated_text')
    if gen_text is not None:
        p.generated_content = str(gen_text)[:100000]

    # Budget — accept 'budget_total' or 'estimated_budget'
    budget_val = data.get('budget_total') or data.get('estimated_budget')
    if budget_val is not None:
        p.estimated_budget = sanitise_float(budget_val)

    if 'currency'   in data: p.currency   = sanitise_string(data['currency'], 10)
    if 'start_date' in data: p.start_date = _parse_date(data['start_date'])
    if 'end_date'   in data: p.end_date   = _parse_date(data['end_date'])

    # Budget breakdown — accept dict/list (store as JSON)
    breakdown = data.get('budget_breakdown')
    if breakdown is not None:
        p.budget_breakdown = breakdown if isinstance(breakdown, (dict, list)) else breakdown

    # Link to funding opportunity
    fid = data.get('funding_id')
    if fid:
        opp = db.session.get(FundingOpportunity, int(fid))
        p.funding_id = opp.funding_id if opp else None
