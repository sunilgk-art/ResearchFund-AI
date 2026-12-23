"""
AI Routes Blueprint — /api/ai/
Provides 6 AI-powered endpoints:
  POST /api/ai/generate-proposal     — Gemini proposal generator
  POST /api/ai/recommend             — NLP/TF-IDF funding recommender
  POST /api/ai/analyze-proposal      — Proposal analyzer
  POST /api/ai/classify-domain       — Research domain classifier
  POST /api/ai/chat                  — AI chat assistant
  GET  /api/ai/status                — API availability status
"""
import os
import time
import logging

from flask import Blueprint, request

from app import db
from app.models.proposal import Proposal
from app.models.funding  import FundingOpportunity
from app.utils.jwt_helper import login_required
from app.utils.responses  import ok, error

logger = logging.getLogger(__name__)

ai_bp = Blueprint('ai', __name__)

# ── Rate-limit store (in-memory, per user, per hour) ──────────
# { user_id: [timestamp, …] }
_rate_store: dict = {}
AI_RATE_LIMIT = int(os.getenv('AI_RATE_LIMIT', 20))   # 0 = disabled


def _check_rate_limit(user_id: int) -> bool:
    """Return True if the user is within the rate limit."""
    if AI_RATE_LIMIT <= 0:
        return True
    now    = time.time()
    window = 3600  # 1 hour
    calls  = _rate_store.get(user_id, [])
    calls  = [t for t in calls if now - t < window]
    _rate_store[user_id] = calls
    if len(calls) >= AI_RATE_LIMIT:
        return False
    calls.append(now)
    _rate_store[user_id] = calls
    return True


# ─────────────────────────────────────────────────────────────
# GET /api/ai/status  (no auth)
# ─────────────────────────────────────────────────────────────
@ai_bp.route('/status', methods=['GET'])
def ai_status():
    """Return AI availability status and candidate Gemini models (no auth required)."""
    from app.services.ai_service import gemini_available, _candidate_models, _resolve_api_key
    api_key_override = (request.headers.get('X-Gemini-Api-Key') or '').strip() or None
    model_override = (request.headers.get('X-Gemini-Model') or '').strip() or None
    effective_key = _resolve_api_key(api_key_override)
    gemini_ok = bool(effective_key) or gemini_available()
    nlp_ok    = True
    try:
        from sklearn.feature_extraction.text import TfidfVectorizer  # noqa: F401
        import nltk                                                    # noqa: F401
    except ImportError:
        nlp_ok = False

    models = _candidate_models(effective_key or None, model_override=model_override)
    return ok({
        'gemini_available': gemini_ok,
        'nlp_available':    nlp_ok,
        'model':            models[0] if gemini_ok and models else None,
        'available_models': models,
        'features': {
            'proposal_generation':    gemini_ok,
            'funding_recommendation': nlp_ok,
            'proposal_analysis':      True,
            'domain_classification':  nlp_ok,
            'chat_assistant':         True,
        }
    })


# ─────────────────────────────────────────────────────────────
# POST /api/ai/verify-key  (no auth)
# ─────────────────────────────────────────────────────────────
@ai_bp.route('/verify-key', methods=['POST'])
def verify_key():
    """Validate a Gemini API key via ListModels and return supported models."""
    from app.services.ai_service import verify_gemini_key
    data = request.get_json(silent=True) or {}
    api_key_override = (
        request.headers.get('X-Gemini-Api-Key') or data.get('api_key') or ''
    ).strip() or None
    valid, models, err_msg = verify_gemini_key(api_key_override)
    return ok({
        'valid': valid,
        'models': models,
        'active_model': models[0] if models else None,
        'error': err_msg,
    })


# ─────────────────────────────────────────────────────────────
# POST /api/ai/generate-proposal
# ─────────────────────────────────────────────────────────────
@ai_bp.route('/generate-proposal', methods=['POST'])
@login_required
def generate_proposal():
    """Generate a full research proposal using Gemini or template fallback."""
    from app.services.ai_service import generate_proposal_meta, compute_ai_score
    current_user = request.current_user

    if not _check_rate_limit(current_user.user_id):
        return error(f'AI rate limit reached ({AI_RATE_LIMIT} req/hr). Try again later.', 429)

    data = request.get_json(silent=True) or {}

    proposal_id = data.get('proposal_id')
    if proposal_id:
        proposal = db.session.get(Proposal, int(proposal_id))
        if not proposal or proposal.user_id != current_user.user_id:
            return error('Proposal not found.', 404)
    else:
        # Build a transient Proposal object from submitted fields
        budget_val = data.get('budget')
        proposal = Proposal(
            user_id              = current_user.user_id,
            research_title       = (data.get('title') or '').strip(),
            research_domain      = (data.get('domain') or '').strip(),
            pi_name              = data.get('pi_name') or current_user.full_name,
            institution          = data.get('institution') or current_user.institution,
            problem_statement    = (data.get('problem_statement') or '').strip(),
            objectives           = (data.get('objectives') or '').strip(),
            methodology          = (data.get('methodology') or '').strip(),
            expected_outcomes    = (data.get('expected_outcomes') or '').strip(),
            estimated_budget     = float(budget_val) if budget_val else None,
            currency             = data.get('currency', 'USD'),
            budget_justification = data.get('budget_justification') or '',
            literature_review    = data.get('literature_review') or '',
            notes                = data.get('notes') or '',
        )

    if not (proposal.research_title or '').strip():
        return error('Research title is required.', 400)

    api_key_override = (request.headers.get('X-Gemini-Api-Key') or data.get('api_key') or '').strip() or None
    model_override = (request.headers.get('X-Gemini-Model') or data.get('model') or '').strip() or None
    try:
        generated_text, used_gemini, model_used = generate_proposal_meta(
            proposal,
            api_key_override=api_key_override,
            model_override=model_override,
        )
        ai_score       = compute_ai_score(proposal)
    except RuntimeError as exc:
        return error(str(exc), 503)
    except Exception:
        logger.exception('Proposal generation error')
        return error('Proposal generation failed. Please try again.', 500)

    # Persist if we have a saved proposal
    if proposal_id and proposal.proposal_id:
        proposal.generated_content = generated_text
        proposal.ai_score          = ai_score
        db.session.commit()

    return ok({
        'generated_text': generated_text,
        'ai_score':       ai_score,
        'proposal_id':    proposal.proposal_id if proposal_id else None,
        'used_gemini':    used_gemini,
        'model':          model_used,
    })


# ─────────────────────────────────────────────────────────────
# POST /api/ai/recommend
# ─────────────────────────────────────────────────────────────
@ai_bp.route('/recommend', methods=['POST'])
@login_required
def recommend_funding():
    """
    NLP/TF-IDF funding recommender.
    Body: { "query": "research description", "top_n": 10 }
    """
    from app.services.ai_service import compute_funding_recommendations
    current_user = request.current_user

    if not _check_rate_limit(current_user.user_id):
        return error(f'AI rate limit reached ({AI_RATE_LIMIT} req/hr). Try again later.', 429)

    data  = request.get_json(silent=True) or {}
    query = (data.get('query') or '').strip()
    top_n = min(int(data.get('top_n', 10)), 20)

    if not query:
        # Default to user's profile interests
        query = ' '.join(filter(None, [
            current_user.research_domain or '',
            current_user.interests or '',
        ]))

    if not query:
        return error('Please provide a research description to find recommendations.', 400)

    opps = FundingOpportunity.query.filter_by(status='open').all()
    if not opps:
        return ok({'results': [], 'query': query, 'total': 0})

    opp_dicts = [o.to_dict() for o in opps]

    try:
        results = compute_funding_recommendations(query, opp_dicts, top_n=top_n)
    except Exception:
        logger.exception('Recommendation engine error')
        return error('Recommendation engine failed. Please try again.', 500)

    return ok({
        'results':      results,
        'query':        query,
        'total':        len(results),
        'nlp_pipeline': 'TF-IDF + Cosine Similarity',
    })


# ─────────────────────────────────────────────────────────────
# POST /api/ai/analyze-proposal
# ─────────────────────────────────────────────────────────────
@ai_bp.route('/analyze-proposal', methods=['POST'])
@login_required
def analyze_proposal_endpoint():
    """Analyze a proposal for completeness, grammar hints, and suggestions."""
    from app.services.ai_service import analyze_proposal
    current_user = request.current_user

    if not _check_rate_limit(current_user.user_id):
        return error(f'AI rate limit reached ({AI_RATE_LIMIT} req/hr). Try again later.', 429)

    data = request.get_json(silent=True) or {}

    proposal_id = data.get('proposal_id')
    if proposal_id:
        proposal = db.session.get(Proposal, int(proposal_id))
        if not proposal or proposal.user_id != current_user.user_id:
            return error('Proposal not found.', 404)
    else:
        budget_val = data.get('budget')
        proposal = Proposal(
            user_id           = current_user.user_id,
            research_title    = data.get('title') or '',
            research_domain   = data.get('domain') or '',
            pi_name           = data.get('pi_name') or '',
            institution       = data.get('institution') or '',
            problem_statement = data.get('problem_statement') or '',
            objectives        = data.get('objectives') or '',
            methodology       = data.get('methodology') or '',
            expected_outcomes = data.get('expected_outcomes') or '',
            estimated_budget  = float(budget_val) if budget_val else None,
        )

    api_key_override = (request.headers.get('X-Gemini-Api-Key') or data.get('api_key') or '').strip() or None
    model_override = (request.headers.get('X-Gemini-Model') or data.get('model') or '').strip() or None
    try:
        analysis = analyze_proposal(
            proposal,
            api_key_override=api_key_override,
            model_override=model_override,
        )
    except Exception:
        logger.exception('Proposal analysis error')
        return error('Analysis failed. Please try again.', 500)

    return ok(analysis)


# ─────────────────────────────────────────────────────────────
# POST /api/ai/classify-domain
# ─────────────────────────────────────────────────────────────
@ai_bp.route('/classify-domain', methods=['POST'])
@login_required
def classify_domain():
    """Classify free-text research description into research domains."""
    from app.services.ai_service import classify_research_domain
    current_user = request.current_user

    if not _check_rate_limit(current_user.user_id):
        return error(f'AI rate limit reached ({AI_RATE_LIMIT} req/hr). Try again later.', 429)

    data = request.get_json(silent=True) or {}
    text = (data.get('text') or '').strip()

    if not text:
        return error('Please provide a research description.', 400)
    if len(text) < 10:
        return error('Description too short — please provide at least 10 characters.', 400)

    try:
        result = classify_research_domain(text)
    except Exception:
        logger.exception('Domain classification error')
        return error('Classification failed. Please try again.', 500)

    return ok(result)


# ─────────────────────────────────────────────────────────────
# POST /api/ai/chat
# ─────────────────────────────────────────────────────────────
@ai_bp.route('/chat', methods=['POST'])
@login_required
def chat():
    """
    AI chat assistant for research funding guidance.
    Body: { "message": "...", "history": [{role, parts}, …], "context": {...} }
    """
    from app.services.ai_service import chat_with_assistant_meta
    current_user = request.current_user

    if not _check_rate_limit(current_user.user_id):
        return error(f'AI rate limit reached ({AI_RATE_LIMIT} req/hr). Try again later.', 429)

    data    = request.get_json(silent=True) or {}
    message = (data.get('message') or '').strip()
    history = data.get('history') or []
    context = data.get('context') if isinstance(data.get('context'), dict) else None
    api_key_override = (request.headers.get('X-Gemini-Api-Key') or data.get('api_key') or '').strip() or None
    model_override = (request.headers.get('X-Gemini-Model') or data.get('model') or '').strip() or None

    if not message:
        return error('Message cannot be empty.', 400)
    if len(message) > 2000:
        return error('Message too long (max 2000 characters).', 400)

    # Sanitize history
    clean_history = []
    for item in history:
        if isinstance(item, dict) and item.get('role') in ('user', 'model'):
            parts = item.get('parts', [])
            if isinstance(parts, list) and parts:
                clean_history.append({
                    'role':  item['role'],
                    'parts': [str(parts[0])[:1000]],
                })

    try:
        reply, used_gemini, model_used = chat_with_assistant_meta(
            message,
            clean_history or None,
            context=context,
            api_key_override=api_key_override,
            model_override=model_override,
        )
    except Exception:
        logger.exception('Chat error')
        return error('Chat assistant unavailable. Please try again.', 500)

    return ok({
        'reply': reply,
        'used_gemini': used_gemini,
        'model': model_used,
    })
