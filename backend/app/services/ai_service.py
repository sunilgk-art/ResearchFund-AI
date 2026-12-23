"""
AI Service — ResearchFund AI
Provides:
  1. Gemini-powered proposal generation
  2. NLP/TF-IDF funding recommendation with cosine similarity
  3. Proposal analysis (completeness, grammar hints, suggestions)
  4. Research domain classifier
  5. AI quality scorer (rule-based)

All Gemini calls are gated by an availability flag so the app works
gracefully when no API key is configured.
"""
from __future__ import annotations

import json
import os
import re
import logging
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.models.proposal import Proposal

logger = logging.getLogger(__name__)

# ─── Gemini client helpers ────────────────────────────────────
_gemini_client = None
_gemini_model  = None
_gemini_ready  = False

DEFAULT_GEMINI_MODELS = [
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
    'gemini-2.0-flash',
    'gemini-2.0-flash-lite',
    'gemini-1.5-flash-latest',
    'gemini-1.5-flash',
]
_DISCOVERED_MODELS_CACHE: dict[str, list[str]] = {}


def _resolve_api_key(api_key_override: str | None = None) -> str:
    key = (api_key_override or os.getenv('GEMINI_API_KEY', '')).strip()
    if not key or key == 'your_gemini_api_key_here':
        return ''
    return key


def _fetch_models_from_api(api_key: str) -> list[str]:
    """Query Gemini ListModels directly and return ranked generateContent model names."""
    url = f"https://generativelanguage.googleapis.com/v1beta/models?key={urllib.parse.quote(api_key, safe='')}"
    req = urllib.request.Request(url, method='GET')
    with urllib.request.urlopen(req, timeout=12) as resp:
        data = json.loads(resp.read().decode('utf-8'))
    available = []
    skip_terms = ('embedding', 'aqa', 'imagen', 'veo', 'tts', 'audio', 'robotics', 'computer-use', 'image')
    for m in data.get('models') or []:
        methods = m.get('supportedGenerationMethods') or []
        if 'generateContent' not in methods:
            continue
        short = (m.get('name') or '').split('/')[-1]
        low = short.lower()
        if not short or any(t in low for t in skip_terms):
            continue
        if 'gemini' in low or 'gemma' in low:
            available.append(short)

    def _rank(name: str) -> tuple[int, str]:
        low = name.lower()
        if low == 'gemini-2.5-flash': return (0, low)
        if low == 'gemini-2.5-flash-lite': return (1, low)
        if low == 'gemini-flash-latest': return (2, low)
        if low == 'gemini-2.0-flash': return (3, low)
        if low == 'gemini-2.0-flash-lite': return (4, low)
        if '2.5-flash' in low: return (5, low)
        if '2.0-flash' in low: return (6, low)
        if 'flash' in low: return (7, low)
        if 'gemini-2.5-pro' in low: return (8, low)
        if 'gemini' in low: return (9, low)
        return (10, low)

    available.sort(key=_rank)
    return available[:10]


def _discover_models(api_key: str) -> list[str]:
    """Cached wrapper around Gemini ListModels for a given API key."""
    if not api_key:
        return []
    cache_key = api_key[:16]
    if cache_key in _DISCOVERED_MODELS_CACHE:
        return _DISCOVERED_MODELS_CACHE[cache_key]
    try:
        available = _fetch_models_from_api(api_key)
        if available:
            _DISCOVERED_MODELS_CACHE[cache_key] = available
            return available
    except Exception as exc:
        logger.warning(f'Gemini ListModels failed: {exc}')
    return []


def verify_gemini_key(api_key_override: str | None = None) -> tuple[bool, list[str], str | None]:
    """Validate an API key live against Gemini ListModels. Returns (valid, models, error)."""
    api_key = _resolve_api_key(api_key_override)
    if not api_key:
        return False, [], 'No Gemini API key configured.'
    try:
        models = _fetch_models_from_api(api_key)
        if models:
            _DISCOVERED_MODELS_CACHE[api_key[:16]] = models
            return True, models, None
        return False, [], 'API key responded, but no generateContent Gemini models were returned.'
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode('utf-8', errors='ignore')
        try:
            err_json = json.loads(err_body)
            msg = (err_json.get('error') or {}).get('message') or err_body
        except Exception:
            msg = err_body or str(exc)
        return False, [], f'HTTP {exc.code}: {msg}'
    except Exception as exc:
        return False, [], str(exc)


def _candidate_models(api_key: str | None = None, model_override: str | None = None) -> list[str]:
    override = (model_override or '').strip()
    env_model = os.getenv('GEMINI_MODEL', '').strip()
    discovered = _discover_models(api_key) if api_key else []
    ordered = (
        ([override] if override else [])
        + ([env_model] if env_model else [])
        + discovered
        + DEFAULT_GEMINI_MODELS
    )
    seen = []
    for m in ordered:
        if m and m not in seen:
            seen.append(m)
    return seen


def _init_gemini(api_key_override: str | None = None) -> bool:
    """Initialise the Gemini client; return True if an API key is configured."""
    global _gemini_client, _gemini_model, _gemini_ready
    api_key = _resolve_api_key(api_key_override)
    if not api_key:
        return False

    try:
        import google.generativeai as genai  # type: ignore
        genai.configure(api_key=api_key)
        model_name = _candidate_models(api_key)[0]
        _gemini_client = genai
        _gemini_model  = genai.GenerativeModel(model_name)
        if not api_key_override:
            _gemini_ready = True
        return True
    except Exception as exc:
        logger.error(f'Gemini init failed: {exc}')
        return False


def _gemini_rest_generate(
    contents: list[dict],
    api_key: str,
    system_instruction: str | None = None,
    temperature: float = 0.6,
    max_tokens: int = 1500,
    model_override: str | None = None,
    disable_thinking: bool = False,
) -> tuple[str, str]:
    """Call Gemini v1beta REST generateContent directly. Returns (text, model_name)."""
    base_payload: dict = {
        'contents': contents,
        'generationConfig': {
            'temperature': temperature,
            'maxOutputTokens': max_tokens,
        },
    }
    if system_instruction:
        base_payload['systemInstruction'] = {
            'parts': [{'text': system_instruction}],
        }

    errors: list[str] = []
    candidates_list = _candidate_models(api_key, model_override=model_override)[:4]

    for model_name in candidates_list:
        payload = {
            'contents': base_payload['contents'],
            'generationConfig': dict(base_payload['generationConfig']),
        }
        if 'systemInstruction' in base_payload:
            payload['systemInstruction'] = base_payload['systemInstruction']
        if disable_thinking and '2.5-flash' in model_name.lower():
            payload['generationConfig']['thinkingConfig'] = {'thinkingBudget': 0}

        body = json.dumps(payload).encode('utf-8')
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{urllib.parse.quote(model_name, safe='.-_')}:generateContent?key={urllib.parse.quote(api_key, safe='')}"
        )
        req = urllib.request.Request(
            url,
            data=body,
            headers={'Content-Type': 'application/json'},
            method='POST',
        )
        try:
            with urllib.request.urlopen(req, timeout=18) as resp:
                data = json.loads(resp.read().decode('utf-8'))
            candidates = data.get('candidates') or []
            if candidates:
                parts = (candidates[0].get('content') or {}).get('parts') or []
                answer_parts = [p.get('text', '') for p in parts if not p.get('thought')]
                text = ''.join(answer_parts).strip()
                if not text:
                    text = ''.join(p.get('text', '') for p in parts).strip()
                if text:
                    return text, model_name
            errors.append(f'{model_name}: empty response')
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode('utf-8', errors='ignore')
            try:
                err_json = json.loads(err_body)
                msg = (err_json.get('error') or {}).get('message') or err_body
            except Exception:
                msg = err_body or str(exc)
            err_str = f'{model_name} HTTP {exc.code}: {msg}'
            errors.append(err_str)
            logger.warning(f'Gemini REST error: {err_str}')
            if exc.code in (400, 401, 403) and ('API key' in msg or 'API_KEY' in msg):
                raise RuntimeError(msg)
        except Exception as exc:
            err_str = f'{model_name}: {exc}'
            errors.append(err_str)
            logger.warning(f'Gemini REST exception: {err_str}')

    raise RuntimeError(' | '.join(errors[:3]) if errors else 'Gemini API request failed.')


def _call_gemini(
    prompt: str,
    temperature: float = 0.7,
    max_tokens: int = 2048,
    api_key_override: str | None = None,
    model_override: str | None = None,
) -> tuple[str, str]:
    """Call Gemini with automatic model fallback. Returns (text, model_name)."""
    api_key = _resolve_api_key(api_key_override)
    if not api_key:
        raise RuntimeError('Gemini API not available. Check GEMINI_API_KEY.')

    contents = [{'role': 'user', 'parts': [{'text': prompt}]}]
    return _gemini_rest_generate(
        contents,
        api_key=api_key,
        temperature=temperature,
        max_tokens=max_tokens,
        model_override=model_override,
    )


# ─── 1. Proposal Generator ────────────────────────────────────

PROPOSAL_SYSTEM = """You are an expert academic research proposal writer with deep knowledge of
funding agencies (NSF, NIH, ERC, DST, Welcome Trust, etc.).
Write a complete, formal, structured research proposal in Markdown.
Be specific, professional, and academically rigorous.
Follow the exact section structure requested."""


def generate_proposal_meta(
    proposal: 'Proposal',
    api_key_override: str | None = None,
    model_override: str | None = None,
) -> tuple[str, bool, str | None]:
    """
    Generate a full research proposal using Gemini.
    Falls back to the structured template generator if Gemini is unavailable.
    Returns (text, used_gemini, model_name).
    """
    title   = proposal.title or 'Research Proposal'
    domain  = proposal.domain or 'Interdisciplinary Research'
    pi      = proposal.pi_name or 'Principal Investigator'
    inst    = proposal.institution or 'Research Institution'
    problem = proposal.problem_statement or ''
    objectives = proposal.objectives or ''
    methodology = proposal.methodology or ''
    outcomes = proposal.expected_outcomes or ''
    budget_str = ''
    if proposal.budget_total and float(proposal.budget_total) > 0:
        budget_str = f"{proposal.currency or 'USD'} {float(proposal.budget_total):,.0f}"

    if _resolve_api_key(api_key_override):
        prompt = f"""{PROPOSAL_SYSTEM}

Generate a complete structured research funding proposal with these exact sections:
# [Title]
## 1. Abstract
## 2. Introduction
## 3. Problem Statement
## 4. Research Objectives
## 5. Literature Review Outline
## 6. Research Methodology
## 7. Expected Outcomes & Impact
## 8. Budget Explanation
## 9. Conclusion

---
INPUT DETAILS:
- **Title:** {title}
- **Research Domain:** {domain}
- **Principal Investigator:** {pi}
- **Institution:** {inst}
- **Problem Statement:** {problem or '(expand from domain context)'}
- **Research Objectives:** {objectives or '(derive logical objectives)'}
- **Methodology:** {methodology or '(suggest appropriate methodology for domain)'}
- **Expected Outcomes:** {outcomes or '(derive from domain and objectives)'}
- **Budget:** {budget_str or 'Not specified'}

Write 150-250 words per section. Use formal academic language suitable for a funding application.
Make the proposal specific to the domain and compelling to reviewers."""

        try:
            text, model_used = _call_gemini(
                prompt,
                temperature=0.65,
                max_tokens=3000,
                api_key_override=api_key_override,
                model_override=model_override,
            )
            return text, True, model_used
        except RuntimeError as exc:
            logger.warning(f'Gemini proposal generation failed, using template: {exc}')

    # ── Fallback: structured template ─────────────────────────
    return _template_proposal(title, domain, pi, inst, problem, objectives, methodology, outcomes, proposal), False, None


def generate_proposal_text(
    proposal: 'Proposal',
    api_key_override: str | None = None,
    model_override: str | None = None,
) -> str:
    text, _, _ = generate_proposal_meta(
        proposal, api_key_override=api_key_override, model_override=model_override
    )
    return text


def _template_proposal(title, domain, pi, inst, problem, objectives, methodology, outcomes, proposal) -> str:
    """High-quality structured template used when Gemini is unavailable."""
    currency = proposal.currency or 'USD'
    if proposal.budget_total and float(proposal.budget_total) > 0:
        budget_line = (
            f'\n## 8. Budget Explanation\n\n'
            f'Total requested funding: **{currency} {float(proposal.budget_total):,.0f}**\n\n'
            f'The budget is allocated across the following categories:\n'
            f'- **Personnel (60%)** – salaries for PI, co-investigators, and research assistants\n'
            f'- **Equipment & Materials (20%)** – hardware, datasets, lab consumables\n'
            f'- **Travel & Dissemination (10%)** – conference attendance and publication fees\n'
            f'- **Overhead / Indirect Costs (10%)** – institutional overhead\n'
        )
    else:
        budget_line = (
            f'\n## 8. Budget Explanation\n\n'
            f'A detailed budget will be provided upon request and will align with funder guidelines.\n'
            f'Typical allocation: Personnel (60%), Equipment (20%), Travel (10%), Overhead (10%).\n'
        )

    p = problem or (
        f'The proposed research addresses a critical and unresolved challenge in the field of {domain}. '
        f'Despite significant advances, fundamental gaps remain that limit practical applications and societal impact. '
        f'This research is motivated by the urgent need for robust, evidence-based solutions.'
    )
    o = objectives or (
        f'1. To investigate the core mechanisms underlying the identified problem in {domain}.\n'
        f'2. To develop novel approaches and frameworks to address these challenges.\n'
        f'3. To evaluate and validate the proposed solutions through rigorous experimentation.\n'
        f'4. To disseminate findings through peer-reviewed publications and open-source contributions.'
    )
    m = methodology or (
        f'This research employs a mixed-methods approach combining quantitative analysis and qualitative evaluation. '
        f'The study proceeds in three phases: (1) comprehensive literature review and problem formulation, '
        f'(2) system design, implementation, and iterative development, '
        f'(3) experimental validation, benchmarking, and stakeholder evaluation.'
    )
    out = outcomes or (
        f'(1) A novel framework advancing the state of the art in {domain}; '
        f'(2) At least two peer-reviewed publications in top-tier venues; '
        f'(3) An open-source implementation accessible to the research community; '
        f'(4) Measurable societal or scientific impact as defined by the funding agency.'
    )

    return f"""# {title}

**Principal Investigator:** {pi}
**Institution:** {inst}
**Research Domain:** {domain}

---

## 1. Abstract

This proposal presents a research initiative titled *"{title}"* conducted at {inst}.
The project aims to make a significant contribution to the field of {domain} by addressing
identified gaps, developing innovative solutions, and generating high-impact outcomes that
benefit the broader scientific community and society at large.

---

## 2. Introduction

The field of {domain} has witnessed remarkable growth over the past decade. However, critical
challenges persist that require systematic investigation. This research project proposes a
comprehensive study that builds upon existing literature while introducing novel perspectives
capable of transforming our understanding and practice in the field.

---

## 3. Problem Statement

{p}

---

## 4. Research Objectives

{o}

---

## 5. Literature Review Outline

The literature review will encompass:
- **Foundational theories and seminal works** in {domain}
- **Recent advancements** (past 5 years) relevant to the problem
- **Methodological landscape** — comparison of existing approaches
- **Identified research gaps** that justify the proposed work
- **Interdisciplinary connections** with adjacent research areas

---

## 6. Research Methodology

{m}

---

## 7. Expected Outcomes & Impact

{out}

---
{budget_line}

## 9. Conclusion

This research project represents a meaningful opportunity to advance knowledge in {domain}.
The proposed work builds on a solid foundation of prior research while introducing novel
perspectives with the potential to transform understanding and practice in the field.

Findings will be disseminated through peer-reviewed publications, open-source releases,
and community engagement — ensuring maximum reach and benefit.

---

*Generated by ResearchFund AI — AI-Driven Research Proposal Assistant*
"""


# ─── 2. NLP/TF-IDF Funding Recommender ───────────────────────

# NLTK data download (safe to call repeatedly)
def _ensure_nltk():
    try:
        import nltk  # type: ignore
        for pkg in ['stopwords', 'punkt', 'wordnet']:
            try:
                nltk.data.find(f'corpora/{pkg}' if pkg != 'punkt' else f'tokenizers/{pkg}')
            except LookupError:
                nltk.download(pkg, quiet=True)
    except Exception:
        pass


_ensure_nltk()


def _preprocess_text(text: str) -> str:
    """
    NLP text preprocessing pipeline:
      1. Unicode normalise + lowercase
      2. Remove special characters / numbers (keep words)
      3. Tokenize
      4. Remove stopwords
      5. Join back
    """
    if not text:
        return ''
    try:
        from nltk.corpus import stopwords  # type: ignore
        from nltk.tokenize import word_tokenize  # type: ignore
        stop_words = set(stopwords.words('english'))
    except Exception:
        stop_words = set()

    # Normalise unicode and lowercase
    text = unicodedata.normalize('NFKD', text).lower()
    # Keep only letters and spaces
    text = re.sub(r'[^a-z\s]', ' ', text)
    # Tokenize
    try:
        from nltk.tokenize import word_tokenize  # type: ignore
        tokens = word_tokenize(text)
    except Exception:
        tokens = text.split()

    # Remove stopwords and short tokens
    tokens = [t for t in tokens if t not in stop_words and len(t) > 2]
    return ' '.join(tokens)


def compute_funding_recommendations(
    user_query: str,
    opportunities: list[dict],
    top_n: int = 10,
) -> list[dict]:
    """
    TF-IDF + Cosine Similarity recommender.

    Parameters
    ----------
    user_query : str
        Free-text description of the user's research interests.
    opportunities : list[dict]
        Each dict must have at least 'id'/'funding_id', 'title', 'description',
        'research_domain', 'tags'.
    top_n : int
        Maximum results to return.

    Returns
    -------
    List of opportunity dicts with an added 'match_score' field (0–100 int).
    """
    if not opportunities:
        return []

    try:
        from sklearn.feature_extraction.text import TfidfVectorizer  # type: ignore
        from sklearn.metrics.pairwise import cosine_similarity         # type: ignore
        import numpy as np                                              # type: ignore
    except ImportError as exc:
        logger.error(f'scikit-learn not available: {exc}')
        return []

    # Build corpus: combine title + domain + description + tags per opportunity
    def _opp_text(o: dict) -> str:
        tags_raw = o.get('tags', '') or ''
        # tags may be a list (from to_dict) or a comma-string
        if isinstance(tags_raw, list):
            tags_str = ' '.join(tags_raw)
        else:
            tags_str = str(tags_raw)
        parts = [
            o.get('title', '') or '',
            o.get('research_domain', '') or o.get('domain', '') or '',
            o.get('description', '') or '',
            tags_str,
            o.get('organization', '') or '',
        ]
        return ' '.join(filter(None, parts))

    processed_query  = _preprocess_text(user_query)
    opp_texts        = [_preprocess_text(_opp_text(o)) for o in opportunities]

    # TF-IDF vectorization (query + all docs together)
    corpus = [processed_query] + opp_texts
    try:
        vectorizer = TfidfVectorizer(
            ngram_range=(1, 2),
            min_df=1,
            max_features=5000,
            sublinear_tf=True,
        )
        tfidf_matrix = vectorizer.fit_transform(corpus)
    except Exception as exc:
        logger.error(f'TF-IDF vectorization failed: {exc}')
        return []

    # Cosine similarity between query (index 0) and each opportunity
    query_vec = tfidf_matrix[0]
    opp_vecs  = tfidf_matrix[1:]
    similarities = cosine_similarity(query_vec, opp_vecs).flatten()

    # Attach scores, sort, return top_n
    results = []
    for i, opp in enumerate(opportunities):
        raw_score = float(similarities[i])
        pct_score = min(100, int(round(raw_score * 100)))
        results.append({**opp, 'match_score': pct_score})

    results.sort(key=lambda x: x['match_score'], reverse=True)
    return [r for r in results if r['match_score'] > 0][:top_n]


# ─── 3. Proposal Analyzer ─────────────────────────────────────

def analyze_proposal(
    proposal: 'Proposal',
    api_key_override: str | None = None,
    model_override: str | None = None,
) -> dict:
    """
    Analyze a proposal and return:
      - completeness_score (0–100)
      - missing_sections  list of str
      - suggestions       list of str
      - grammar_hints     list of str (Gemini) or [] (fallback)
      - eligibility_reminders list of str
    """
    missing  = []
    suggestions = []
    grammar_hints = []
    eligibility_reminders = []
    score = 0

    # ── Section completeness ──────────────────────────────────
    section_checks = [
        (proposal.title,             15, 'Research Title',
         'Your title should be specific, keyword-rich, and under 15 words.'),
        (proposal.domain,             5,  'Research Domain',
         'Specify your research domain to match relevant funding calls.'),
        (proposal.pi_name,            5,  'Principal Investigator Name',
         'Include the PI name as most funders require named researchers.'),
        (proposal.institution,        5,  'Institution',
         'List your institution — funders often require institutional affiliation.'),
        (proposal.problem_statement, 20, 'Problem Statement',
         'Expand your problem statement: describe significance, context, and research gap (200+ words).'),
        (proposal.objectives,        20, 'Research Objectives',
         'List 3–5 specific, measurable, and achievable objectives using action verbs.'),
        (proposal.methodology,       15, 'Methodology',
         'Detail your research design, data collection methods, tools, and timeline.'),
        (proposal.expected_outcomes, 10, 'Expected Outcomes',
         'Specify deliverables, publications, tools, and broader societal impact.'),
        (proposal.budget_total,       5,  'Budget',
         'Provide a detailed budget with justification for each major cost category.'),
    ]

    for value, weight, section_name, suggestion in section_checks:
        if not value or (isinstance(value, str) and len(value.strip()) < 20):
            missing.append(section_name)
            suggestions.append(suggestion)
        else:
            if isinstance(value, str):
                length_bonus = min(1.0, len(value) / 200)
                score += int(weight * length_bonus)
            else:
                score += weight

    score = min(score, 100)

    # ── Length / depth checks ─────────────────────────────────
    if proposal.problem_statement and len(proposal.problem_statement) < 100:
        suggestions.append('Problem statement is too brief (< 100 chars). Expand with specific evidence.')
    if proposal.objectives and len(proposal.objectives) < 80:
        suggestions.append('Objectives are too short. Add at least 3 measurable objectives.')
    if proposal.methodology and len(proposal.methodology) < 100:
        suggestions.append('Methodology section needs more detail — mention specific tools and methods.')

    # ── Eligibility reminders ─────────────────────────────────
    domain = (proposal.domain or '').lower()
    if 'ai' in domain or 'machine learning' in domain or 'artificial' in domain:
        eligibility_reminders.append('NSF AI grants require IRB approval for human-subjects data.')
        eligibility_reminders.append('Describe data privacy and bias-mitigation plans.')
    if 'health' in domain or 'medicine' in domain or 'clinical' in domain:
        eligibility_reminders.append('NIH applications typically require ORCID IDs for all investigators.')
        eligibility_reminders.append('Include ethics/IRB approval details for human subjects research.')
    if 'climate' in domain or 'environment' in domain:
        eligibility_reminders.append('Horizon Europe grants require consortium of 3+ EU institutions.')
    eligibility_reminders.append('Verify citizenship/residency requirements for international grants.')
    eligibility_reminders.append('Check institutional overhead rates match funder caps (usually ≤26%).')

    # ── Gemini grammar / clarity hints ───────────────────────
    used_gemini = False
    model_used = None
    if _resolve_api_key(api_key_override) and proposal.problem_statement and len(proposal.problem_statement) > 50:
        try:
            analysis_prompt = f"""You are an expert academic writing reviewer. Analyze this research proposal excerpt and provide:
1. Three specific grammar or clarity improvements (concise, actionable)
2. Two suggestions to strengthen academic tone

Proposal excerpt:
Title: {proposal.title or 'N/A'}
Domain: {proposal.domain or 'N/A'}
Problem Statement: {proposal.problem_statement[:600]}
Objectives: {(proposal.objectives or '')[:400]}

Respond in this exact JSON format (no markdown, just JSON):
{{
  "grammar_hints": ["hint 1", "hint 2", "hint 3"],
  "tone_suggestions": ["suggestion 1", "suggestion 2"]
}}"""
            raw, model_used = _call_gemini(
                analysis_prompt,
                temperature=0.3,
                max_tokens=512,
                api_key_override=api_key_override,
                model_override=model_override,
            )
            # Parse JSON from response
            json_match = re.search(r'\{.*\}', raw, re.DOTALL)
            if json_match:
                import json
                parsed = json.loads(json_match.group())
                grammar_hints = parsed.get('grammar_hints', [])
                tone_sugg     = parsed.get('tone_suggestions', [])
                suggestions   = tone_sugg + [s for s in suggestions if s not in tone_sugg]
                used_gemini   = True
        except Exception as exc:
            logger.warning(f'Gemini analysis failed: {exc}')

    if not grammar_hints:
        grammar_hints = [
            'Use active voice: "We will develop…" instead of "It will be developed…".',
            'Avoid ambiguous qualifiers ("some", "various") — be specific.',
            'Each objective should start with an action verb (Develop, Evaluate, Implement).',
        ]

    return {
        'completeness_score': score,
        'missing_sections':   missing,
        'suggestions':        suggestions,
        'grammar_hints':      grammar_hints,
        'eligibility_reminders': eligibility_reminders,
        'used_gemini':        used_gemini,
        'model':              model_used,
    }


# ─── 4. Research Domain Classifier ───────────────────────────

DOMAIN_KEYWORDS: dict[str, list[str]] = {
    'Artificial Intelligence': [
        'ai', 'artificial intelligence', 'machine learning', 'deep learning',
        'neural network', 'nlp', 'natural language', 'computer vision',
        'reinforcement learning', 'transformer', 'llm', 'generative ai',
        'robotics', 'autonomous', 'chatbot',
    ],
    'Biotechnology': [
        'biotechnology', 'crispr', 'gene editing', 'genomics', 'proteomics',
        'synthetic biology', 'bioinformatics', 'fermentation', 'bioprocess',
        'genetic engineering', 'dna', 'rna', 'sequencing',
    ],
    'Healthcare & Medicine': [
        'healthcare', 'medicine', 'clinical', 'patient', 'disease', 'drug',
        'treatment', 'diagnosis', 'cancer', 'neurology', 'cardiology',
        'epidemiology', 'public health', 'mental health', 'therapy',
        'pharmaceutical', 'biomedical',
    ],
    'Climate & Environment': [
        'climate', 'environment', 'sustainability', 'carbon', 'renewable',
        'solar', 'wind energy', 'greenhouse', 'pollution', 'ecology',
        'biodiversity', 'conservation', 'ocean', 'atmosphere', 'net zero',
    ],
    'Computer Science': [
        'computer science', 'software', 'algorithm', 'database', 'network',
        'cybersecurity', 'cloud computing', 'distributed', 'operating system',
        'programming', 'data structure', 'complexity', 'web',
    ],
    'Engineering & Technology': [
        'engineering', 'mechanical', 'electrical', 'civil', 'structural',
        'materials', 'nanotechnology', 'photonics', 'semiconductor',
        'manufacturing', 'automation', 'control systems', 'robotics',
        'aerospace', 'energy systems',
    ],
    'Life Sciences': [
        'life sciences', 'biology', 'chemistry', 'biochemistry', 'microbiology',
        'cell biology', 'molecular', 'physiology', 'neuroscience',
        'pharmacology', 'immunology', 'virology',
    ],
    'Global Health': [
        'global health', 'tropical disease', 'malaria', 'tuberculosis',
        'hiv', 'pandemic', 'vaccine', 'developing world', 'low-income',
        'humanitarian', 'sanitation', 'nutrition',
    ],
    'Humanities & Social Sciences': [
        'sociology', 'psychology', 'economics', 'political science',
        'anthropology', 'history', 'philosophy', 'linguistics',
        'education', 'gender studies', 'cultural', 'policy',
    ],
    'Social Innovation': [
        'social innovation', 'social impact', 'community', 'nonprofit',
        'poverty', 'inequality', 'civic', 'entrepreneurship', 'startup',
        'inclusive', 'accessibility', 'social enterprise',
    ],
    'Science & Technology': [
        'materials science', 'nanomaterials', 'optics', 'photonics',
        'spectroscopy', 'interdisciplinary', 'dst', 'serb', 'stem',
    ],
    'Physics & Mathematics': [
        'physics', 'quantum', 'astronomy', 'astrophysics', 'mathematics',
        'statistics', 'algebra', 'topology', 'differential equations',
        'particle physics', 'condensed matter', 'theoretical physics',
    ],
    'Cloud Computing': [
        'cloud', 'aws', 'azure', 'google cloud', 'serverless', 'microservices',
        'kubernetes', 'docker', 'devops', 'infrastructure', 'saas', 'paas',
    ],
}


def classify_research_domain(text: str) -> dict:
    """
    Identify relevant research domains from free-text using keyword matching
    + TF-IDF similarity. Returns top 3 domain matches with confidence scores.
    """
    if not text:
        return {'domains': [], 'primary_domain': None}

    text_lower = text.lower()
    scores: dict[str, float] = {}

    # Keyword counting approach
    for domain, keywords in DOMAIN_KEYWORDS.items():
        count = sum(1 for kw in keywords if kw in text_lower)
        if count > 0:
            # Normalise by number of keywords to avoid bias
            scores[domain] = count / len(keywords)

    if not scores:
        # TF-IDF fallback if no keyword matches
        try:
            from sklearn.feature_extraction.text import TfidfVectorizer  # type: ignore
            from sklearn.metrics.pairwise import cosine_similarity         # type: ignore
            domain_docs = [' '.join(kws) for kws in DOMAIN_KEYWORDS.values()]
            corpus = [_preprocess_text(text)] + [_preprocess_text(d) for d in domain_docs]
            vect = TfidfVectorizer(ngram_range=(1, 2))
            mat  = vect.fit_transform(corpus)
            sims = cosine_similarity(mat[0], mat[1:]).flatten()
            for i, domain in enumerate(DOMAIN_KEYWORDS.keys()):
                if sims[i] > 0.01:
                    scores[domain] = float(sims[i])
        except Exception:
            pass

    if not scores:
        return {'domains': [], 'primary_domain': None}

    # Sort and return top 3
    top = sorted(scores.items(), key=lambda x: x[1], reverse=True)[:3]
    total = sum(s for _, s in top) or 1.0
    domains = [
        {
            'domain': d,
            'confidence': min(99, int(round(s / total * 100))),
        }
        for d, s in top
    ]
    return {
        'domains': domains,
        'primary_domain': domains[0]['domain'] if domains else None,
    }


# ─── 5. AI Chat Assistant ─────────────────────────────────────

CHAT_SYSTEM = """You are ResearchFund AI Assistant — an accurate, helpful academic research and grant-writing assistant.
Rules for every response:
1. Answer the user's EXACT question directly and accurately first. Never give generic menus or off-topic replies.
2. Treat Proposal Builder Context as background reference ONLY: if the user asks about a different research topic, domain, technical concept, or general question, answer what they asked rather than forcing their profile/proposal domain onto it. Only tailor to Proposal Builder Context when they ask about their current proposal or ask to draft/improve sections without specifying another topic.
3. When Database Funding Opportunities are listed below, cite ONLY the grants that genuinely match the user's query (with exact organization, amount, and deadline); never invent fake grants, and if none in the database match, say so clearly while still answering helpfully.
4. Keep formatting concise with clear headings or bullet points."""


def _build_strict_contents(history: list[dict] | None, user_message: str) -> list[dict]:
    """Build strictly alternating user/model contents ending with the current user_message."""
    contents: list[dict] = []
    for item in history or []:
        if not isinstance(item, dict):
            continue
        role = item.get('role')
        if role not in ('user', 'model'):
            continue
        parts = item.get('parts') or []
        text = str(parts[0]).strip() if parts else ''
        if not text:
            continue
        # Merge consecutive same-role messages to guarantee strict alternation
        if contents and contents[-1]['role'] == role:
            contents[-1]['parts'][0]['text'] += '\n' + text
        else:
            contents.append({'role': role, 'parts': [{'text': text}]})

    # Remove trailing user message if frontend accidentally included the current message in history
    if contents and contents[-1]['role'] == 'user' and contents[-1]['parts'][0]['text'].strip() == user_message.strip():
        contents.pop()

    if contents and contents[-1]['role'] == 'user':
        contents[-1]['parts'][0]['text'] += '\n' + user_message
    else:
        contents.append({'role': 'user', 'parts': [{'text': user_message}]})

    # Gemini requires first turn to be 'user'
    while contents and contents[0]['role'] != 'user':
        contents.pop(0)

    return contents


def _relevant_grants_context(query: str, domain_hint: str = '') -> str:
    """Fetch top relevant open grants from DB to ground Gemini responses."""
    try:
        from app.models.funding import FundingOpportunity
        opps = FundingOpportunity.query.filter(
            FundingOpportunity.status.in_(['open', 'closing-soon'])
        ).all()
        if not opps:
            return ''
        opp_dicts = [o.to_dict() for o in opps]
        q_low = query.lower()
        matched_domains = [
            d for d in DOMAIN_KEYWORDS
            if d.lower() in q_low or (d == 'Artificial Intelligence' and re.search(r'\bai\b', q_low))
        ]
        matches = compute_funding_recommendations(query, opp_dicts, top_n=6)
        if not matches and domain_hint:
            matches = compute_funding_recommendations(domain_hint, opp_dicts, top_n=5)
        if matched_domains:
            dom_opps = [o for o in opp_dicts if (o.get('domain') or o.get('research_domain')) in matched_domains]
            seen_ids = {m.get('id') or m.get('funding_id') for m in matches}
            for o in dom_opps:
                oid = o.get('id') or o.get('funding_id')
                if oid not in seen_ids:
                    matches.insert(0, o)
                    seen_ids.add(oid)
            matches = matches[:6]
        if not matches:
            matches = opp_dicts[:5]
        lines = []
        for m in matches:
            sym = '₹' if m.get('currency') == 'INR' else '$'
            amt = int(m.get('amount') or 0)
            desc = (m.get('description') or '')[:120].strip()
            elig = m.get('eligibility') or 'Check announcement'
            lines.append(
                f"- {m['title']} | {m.get('organization')} | Domain: {m.get('domain')} | {sym}{amt:,} | "
                f"Deadline: {m.get('deadline') or 'Open'} | Eligibility: {elig} | {desc}"
            )
        return "\n".join(lines)
    except Exception:
        return ''


def _format_proposal_context(context: dict | None) -> str:
    if not isinstance(context, dict):
        return ''
    parts = []
    if context.get('title'):
        parts.append(f"Title: {context['title']}")
    if context.get('domain'):
        parts.append(f"Domain: {context['domain']}")
    if context.get('pi_name'):
        parts.append(f"PI: {context['pi_name']}")
    if context.get('institution'):
        parts.append(f"Institution: {context['institution']}")
    if context.get('problem_statement'):
        parts.append(f"Current Problem Statement: {str(context['problem_statement'])[:500]}")
    if context.get('objectives'):
        parts.append(f"Current Objectives: {str(context['objectives'])[:400]}")
    if context.get('methodology'):
        parts.append(f"Current Methodology: {str(context['methodology'])[:400]}")
    if context.get('budget_total'):
        parts.append(f"Budget: {context.get('currency', 'USD')} {context['budget_total']}")
    return "\n".join(parts)


def chat_with_assistant_meta(
    user_message: str,
    history: list[dict] | None = None,
    context: dict | None = None,
    api_key_override: str | None = None,
    model_override: str | None = None,
) -> tuple[str, bool, str | None]:
    """
    Multi-turn AI chat assistant using Gemini REST API (with strict alternation,
    proposal context, database grounding, and model fallback).
    Returns: (reply_text, used_gemini, model_name)
    """
    api_key = _resolve_api_key(api_key_override)
    ctx_block = _format_proposal_context(context)
    if api_key:
        system_parts = [CHAT_SYSTEM]
        if ctx_block:
            system_parts.append(f"Proposal Builder Context (background only):\n{ctx_block}")
        grant_triggers = (
            'fund', 'grant', 'opportun', 'suggest', 'recommend', 'deadline', 'eligib',
            'fellowship', 'award', 'nsf', 'nih', 'dst', 'serb', 'erc', 'gates', 'horizon', 'darpa',
        )
        if any(w in user_message.lower() for w in grant_triggers):
            domain_hint = context.get('domain', '') if isinstance(context, dict) else ''
            grants_ctx = _relevant_grants_context(user_message, domain_hint=domain_hint)
            if grants_ctx:
                system_parts.append(f"Database Funding Opportunities:\n{grants_ctx}")

        system_instruction = "\n\n".join(system_parts)
        contents = _build_strict_contents(history, user_message)
        try:
            text, model_name = _gemini_rest_generate(
                contents,
                api_key=api_key,
                system_instruction=system_instruction,
                temperature=0.5,
                max_tokens=1500,
                model_override=model_override,
                disable_thinking=True,
            )
            return text, True, model_name
        except Exception as exc:
            logger.warning(f'Chat assistant Gemini call failed: {exc}')
            return (
                f"⚠️ Gemini API could not process your request: {exc}\n\n"
                "Please check your Gemini API key, selected model, or quota at https://aistudio.google.com/app/apikey."
            ), False, None

    # ── Local intelligent fallback ────────────────────────────
    return _rule_based_chat(user_message, context=context), False, None


def chat_with_assistant(
    user_message: str,
    history: list[dict] | None = None,
    context: dict | None = None,
    api_key_override: str | None = None,
) -> str:
    reply, _, _ = chat_with_assistant_meta(
        user_message, history=history, context=context, api_key_override=api_key_override
    )
    return reply


def _rule_based_chat(message: str, context: dict | None = None) -> str:
    """Intelligent local research assistant using proposal context, DB grants, TF-IDF matching, and domain classification."""
    msg = message.lower().strip()
    ctx = context if isinstance(context, dict) else {}
    ctx_title = (ctx.get('title') or '').strip()
    ctx_domain = (ctx.get('domain') or '').strip() or 'your research domain'

    if msg in {'hi', 'hello', 'hey', 'hii', 'help', 'start'}:
        return (
            "Hello! I'm your ResearchFund AI Assistant. Ask me a specific question such as:\n\n"
            "- **Suggest AI or Healthcare grants** (searches live database opportunities)\n"
            "- **Draft a problem statement** (tailored to your title & domain)\n"
            "- **How to write methodology / objectives / abstract**\n"
            "- **How to plan and justify a grant budget**"
        )

    grant_triggers = (
        'grant', 'grants', 'funding', 'opportunit', 'fellowship', 'scholarship',
        'nsf', 'nih', 'dst', 'serb', 'erc', 'gates', 'horizon', 'darpa', 'award',
    )
    if any(w in msg for w in grant_triggers):
        try:
            from app.models.funding import FundingOpportunity
            opps = FundingOpportunity.query.filter(
                FundingOpportunity.status.in_(['open', 'closing-soon'])
            ).all()
            if opps:
                opp_dicts = [o.to_dict() for o in opps]
                matched_domains = [
                    d for d in DOMAIN_KEYWORDS
                    if d.lower() in msg or (d == 'Artificial Intelligence' and re.search(r'\bai\b', msg))
                ]
                matches = compute_funding_recommendations(message, opp_dicts, top_n=4)
                if matched_domains:
                    dom_opps = [o for o in opp_dicts if (o.get('domain') or o.get('research_domain')) in matched_domains]
                    if dom_opps:
                        matches = dom_opps[:4]
                if not matches:
                    matches = opp_dicts[:4]
                lines = ["Here are matching **Funding Opportunities** from your database:\n"]
                for m in matches:
                    sym = '₹' if m.get('currency') == 'INR' else '$'
                    amt = int(m.get('amount') or 0)
                    score_txt = f" ({m['match_score']}% match)" if m.get('match_score') else ''
                    lines.append(
                        f"- **{m['title']}**{score_txt} – {m.get('organization')} · {sym}{amt:,} · Deadline: {m.get('deadline') or 'Open'}"
                    )
                lines.append("\nOpen **Opportunities** to save any of these or start a linked proposal.")
                return "\n".join(lines)
        except Exception:
            pass

    if any(p in msg for p in ('problem statement', 'research gap', 'write abstract', 'draft abstract', 'draft an abstract')):
        if ctx_title or ctx.get('domain'):
            subject = f"**{ctx_title}**" if ctx_title else f"your project in **{ctx_domain}**"
            return (
                f"Here is a draft **Problem Statement** tailored to {subject}:\n\n"
                f"Despite rapid progress in {ctx_domain}, critical limitations remain in scalability, reliability, "
                f"and real-world deployment. Existing approaches addressing {ctx_title or ctx_domain} suffer from high operational "
                f"complexity, limited generalizability across diverse benchmarks, and lack of standardized evaluation.\n\n"
                f"This project addresses these gaps by designing a rigorous, reproducible framework in {ctx_domain} "
                f"that achieves measurable performance gains and translates directly into high-impact outcomes."
            )
        return (
            "Writing a compelling **Problem Statement & Abstract**:\n\n"
            "- **Hook & Context** – Quantify the real-world impact in 1–2 sentences.\n"
            "- **Research Gap** – Explain specifically what existing methods fail to solve.\n"
            "- **Proposed Solution** – Summarize your core innovation and measurable target outcome.\n"
            "- **Tip** – Enter a **Research Title** and **Domain** in Step 1, then ask me again for a custom draft!"
        )

    if any(p in msg for p in ('methodology', 'experimental design', 'evaluation metrics', 'research design')):
        return (
            f"Recommended **Research Methodology** structure for {ctx_domain}:\n\n"
            "- **Phase 1: Data & Baseline Setup** – Define datasets, sample sizes, preprocessing, and baseline models/methods.\n"
            "- **Phase 2: Core System / Experimental Design** – Detail your proposed architecture or experimental protocol.\n"
            "- **Phase 3: Evaluation & Validation** – Specify quantitative KPIs (e.g., accuracy, F1-score, RMSE, ablation studies).\n"
            "- **Ethics & Reproducibility** – Note data privacy, IRB/safety compliance, and open-source release."
        )

    if any(p in msg for p in ('objective', 'research goal', 'aims', 'hypothesis', 'hypotheses')):
        return (
            "Crafting strong **Research Objectives**:\n\n"
            "- Use **SMART** criteria: Specific, Measurable, Achievable, Relevant, and Time-bound.\n"
            "- Keep to **3–5 numbered objectives**, each starting with an action verb (*Design, Develop, Validate, Evaluate*).\n"
            "- Link every objective directly to a deliverable in your Methodology and Timeline."
        )

    if any(p in msg for p in ('literature review', 'prior work', 'citation', 'publication')):
        return (
            "Strengthening your **Literature Review & Track Record**:\n\n"
            "- Group prior work by theme/method and highlight limitations of the past 3–5 years.\n"
            "- End with a clear bridge showing how your proposal resolves those gaps.\n"
            "- Add your published papers in **My Publications** to showcase prior domain expertise."
        )

    if any(p in msg for p in ('ai score', 'completeness score', 'improve score', 'quality score')):
        return (
            "How to boost your **AI Quality Score** toward 90+:\n\n"
            "- Fill all core fields: Title, Domain, Problem Statement, Objectives, Methodology, Outcomes, and Budget.\n"
            "- Aim for **150+ characters** of concrete detail in Problem Statement, Objectives, and Methodology.\n"
            "- Click **Analyze with AI** on the right panel to detect any missing sections or writing tips."
        )

    if any(p in msg for p in ('proposal structure', 'proposal format', 'proposal sections', 'how to write a proposal')):
        return (
            "A winning grant proposal typically follows this structure:\n\n"
            "- **Abstract** – Concise 150–250 word overview\n"
            "- **Problem Statement** – Quantified need and research gap\n"
            "- **Research Objectives** – 3–5 measurable goals\n"
            "- **Literature Review** – State of the art and positioning\n"
            "- **Methodology** – Data, architecture, experiments, and metrics\n"
            "- **Expected Outcomes & Budget** – Deliverables and itemised justification\n\n"
            "Complete Steps 1–5 and click **Generate Full Proposal with AI** to draft all sections."
        )

    if any(w in msg for w in ('eligib', 'qualify', 'who can apply')):
        return (
            "Common **Grant Eligibility** checks:\n\n"
            "- **Career Stage** – Early-career (< 5–7 yrs post-PhD), PhD student, or senior PI.\n"
            "- **Region & Affiliation** – Federal grants (NSF, NIH, DST) often require host institution registration in that country.\n"
            "- **Domain Fit** – Align your abstract keywords with the agency's focus areas.\n\n"
            "Always confirm exact eligibility rules on the official funder announcement."
        )

    if any(w in msg for w in ('budget', 'cost', 'overhead', 'indirect')):
        return (
            "Research **Budget Planning** guidelines:\n\n"
            "- **Personnel (~55–65%)** – PI summer salary, postdocs, PhD/research assistants.\n"
            "- **Equipment & Supplies (~15–20%)** – Compute, lab instruments, cloud credits.\n"
            "- **Travel & Dissemination (~10%)** – Conferences and open-access publication fees.\n"
            "- **Indirect / Overhead (~10–20%)** – Verify the funder's institutional cap.\n\n"
            "Use the **Budget Breakdown** rows in Step 4 and justify each major line item."
        )

    if any(w in msg for w in ('deadline', 'timeline')):
        return (
            "**Deadline & Timeline** best practices:\n\n"
            "- Submit internal institutional approvals **2–3 weeks** before the agency deadline.\n"
            "- Check **Upcoming Deadlines** on your Dashboard or sort Opportunities by **Deadline: Soonest**.\n"
            "- Watch out for earlier Letter of Intent (LOI) cutoffs."
        )

    # Search live database opportunities by TF-IDF for arbitrary topic queries
    try:
        from app.models.funding import FundingOpportunity
        opps = FundingOpportunity.query.filter(FundingOpportunity.status.in_(['open', 'closing-soon'])).all()
        if opps:
            opp_dicts = [o.to_dict() for o in opps]
            matches = compute_funding_recommendations(message, opp_dicts, top_n=4)
            if matches:
                lines = ["Here are matching **Funding Opportunities** from your database:\n"]
                for m in matches:
                    sym = '₹' if m.get('currency') == 'INR' else '$'
                    amt = int(m.get('amount') or 0)
                    score_txt = f" ({m['match_score']}% match)" if m.get('match_score') else ''
                    lines.append(
                        f"- **{m['title']}**{score_txt} – {m.get('organization')} · {sym}{amt:,} · Deadline: {m.get('deadline') or 'Open'}"
                    )
                lines.append("\nOpen **Opportunities** to save any of these or start a linked proposal.")
                return "\n".join(lines)
    except Exception:
        pass

    # Fallback domain classification for arbitrary research topics
    classified = classify_research_domain(message)
    if classified.get('primary_domain'):
        doms = ', '.join(f"**{d['domain']}** ({d['confidence']}%)" for d in classified['domains'])
        return (
            f"Your query aligns closest with: {doms}.\n\n"
            "- Filter **Opportunities** by that domain to view matching grants.\n"
            "- Or ask me about **methodology**, **objectives**, **budget**, or **matching grants** for your topic!"
        )

    return (
        "I can help with **matching grants**, **proposal sections** (abstract, problem statement, objectives, methodology), "
        "**budget planning**, **eligibility**, or **improving your AI score**.\n\n"
        "Try asking something specific like *\"Suggest AI or Healthcare grants\"* or *\"How should I write my methodology?\"*"
    )


# ─── 6. AI Quality Scorer ─────────────────────────────────────

def compute_ai_score(proposal: 'Proposal') -> int:
    """
    Compute a 0–100 quality score based on proposal completeness and depth.
    Weights mirror what funding agencies typically evaluate.
    """
    score = 0
    checks = [
        (proposal.title,             10),
        (proposal.domain,             5),
        (proposal.pi_name,            5),
        (proposal.institution,        5),
        (proposal.problem_statement, 20),
        (proposal.objectives,        20),
        (proposal.methodology,       20),
        (proposal.expected_outcomes, 10),
        (proposal.budget_total,       5),
    ]
    for value, weight in checks:
        if value:
            if isinstance(value, str):
                length_bonus = min(1.0, len(value) / 150)
                score += int(weight * length_bonus)
            else:
                score += weight

    return min(score, 100)


# ─── Utility: check if Gemini is available ───────────────────

def gemini_available() -> bool:
    """Return True if Gemini API is configured and working."""
    return _init_gemini()
