"""
Backend API Test Suite
Run: python run_tests.py
"""
import warnings, json, sys, os, time
warnings.filterwarnings('ignore')
sys.path.insert(0, os.path.dirname(__file__))

from app import create_app, db

app = create_app()
client = app.test_client()

results = []

def test(name, r, expected_status, check_fn=None):
    passed = r.status_code == expected_status
    data = {}
    try:
        data = json.loads(r.data)
    except Exception:
        pass
    if passed and check_fn:
        try:
            passed = bool(check_fn(data))
        except Exception as ex:
            passed = False
            print(f"  check_fn raised: {ex}")
    results.append({
        'id': name,
        'status': r.status_code,
        'pass': passed,
        'snippet': str(data)[:100]
    })
    return data


with app.app_context():
    db.create_all()

    # ── Health ────────────────────────────────────────────
    r = client.get('/api/health')
    test('TC-B01 Health Check', r, 200, lambda d: d.get('db_online') is True)

    # ── Auth: Registration ────────────────────────────────
    r = client.post('/api/auth/register', json={})
    test('TC-B02 Register Missing Fields', r, 400)

    r = client.post('/api/auth/register', json={
        'full_name': 'Test', 'email': 'bademail', 'password': 'Test@1234', 'role': 'researcher'
    })
    test('TC-B03 Register Invalid Email', r, 400)

    r = client.post('/api/auth/register', json={
        'full_name': 'Test', 'email': 'test@example.com', 'password': 'weak', 'role': 'researcher'
    })
    test('TC-B04 Register Weak Password', r, 400)

    r = client.post('/api/auth/register', json={
        'full_name': 'Test', 'email': 'test@example.com',
        'password': 'Test@1234', 'role': 'industry professional'
    })
    test('TC-B05 Register Invalid Role', r, 400)

    # Use timestamp-unique email to avoid conflicts between test runs
    _ts = str(int(time.time()))
    test_email = f'testuser_{_ts}@test.com'

    r = client.post('/api/auth/register', json={
        'full_name': 'John Doe', 'email': test_email,
        'password': 'Test@1234', 'role': 'researcher'
    })
    d = test('TC-B06 Register Valid User', r, 201,
             lambda d: 'data' in d and 'token' in d.get('data', {}))
    token = d.get('data', {}).get('token', '')

    r = client.post('/api/auth/register', json={
        'full_name': 'John Doe', 'email': test_email,
        'password': 'Test@1234', 'role': 'researcher'
    })
    test('TC-B07 Register Duplicate Email', r, 409)

    # ── Auth: Login ──────────────────────────────────────
    r = client.post('/api/auth/login', json={'email': test_email, 'password': 'wrong'})
    test('TC-B08 Login Invalid Credentials', r, 401)

    r = client.post('/api/auth/login', json={'email': test_email, 'password': 'Test@1234'})
    d = test('TC-B09 Login Valid', r, 200,
             lambda d: 'token' in d.get('data', {}))
    token = d.get('data', {}).get('token', token)

    r = client.get('/api/auth/me', headers={'Authorization': f'Bearer {token}'})
    test('TC-B10 Auth Me With Token', r, 200, lambda d: 'data' in d)

    r = client.get('/api/auth/me')
    test('TC-B11 Auth Me No Token', r, 401)

    # ── Funding ───────────────────────────────────────────
    r = client.get('/api/funding/')
    test('TC-B12 Funding List', r, 200)

    r = client.get('/api/funding/domains')
    test('TC-B13 Funding Domains', r, 200)

    r = client.get('/api/funding/99999')
    test('TC-B14 Funding 404', r, 404)

    r = client.post('/api/funding/1/save', json={})
    test('TC-B15 Save Funding No Auth', r, 401)

    # Seed funding data for search tests
    from app.models.funding import FundingOpportunity
    from datetime import date
    if FundingOpportunity.query.count() == 0:
        db.session.add(FundingOpportunity(
            title='NSF AI Grant', organization='NSF',
            research_domain='Artificial Intelligence',
            funding_amount=500000, currency='USD',
            application_deadline=date(2027, 3, 15),
            status='open'
        ))
        db.session.commit()

    r = client.get('/api/funding/?q=AI')
    test('TC-B16 Funding Search', r, 200)

    r = client.get('/api/funding/?domain=Artificial+Intelligence')
    test('TC-B17 Funding Filter Domain', r, 200)

    # ── AI ────────────────────────────────────────────────
    r = client.get('/api/ai/status')
    test('TC-B18 AI Status No Auth', r, 200,
         lambda d: 'data' in d and 'nlp_available' in d.get('data', {}))

    r = client.post('/api/ai/chat', json={'message': 'Hello'})
    test('TC-B19 AI Chat No Auth', r, 401)

    r = client.post('/api/ai/chat', json={'message': 'How do I write a proposal?'},
                    headers={'Authorization': f'Bearer {token}'})
    test('TC-B20 AI Chat With Auth', r, 200,
         lambda d: 'reply' in d.get('data', {}))

    r = client.post('/api/ai/chat', json={'message': ''},
                    headers={'Authorization': f'Bearer {token}'})
    test('TC-B21 AI Chat Empty Message', r, 400)

    r = client.post('/api/ai/recommend', json={},
                    headers={'Authorization': f'Bearer {token}'})
    test('TC-B22 AI Recommend No Query', r, 400)

    r = client.post('/api/ai/recommend',
                    json={'query': 'machine learning neural networks'},
                    headers={'Authorization': f'Bearer {token}'})
    test('TC-B23 AI Recommend With Query', r, 200)

    r = client.post('/api/ai/classify-domain',
                    json={'text': 'machine learning deep learning neural networks'},
                    headers={'Authorization': f'Bearer {token}'})
    test('TC-B24 AI Classify Domain', r, 200,
         lambda d: 'primary_domain' in d.get('data', {}))

    r = client.post('/api/ai/analyze-proposal', json={
        'title': 'AI for Healthcare', 'domain': 'Artificial Intelligence',
        'problem_statement': 'Early detection of disease using AI is challenging.',
        'objectives': '1. Build model. 2. Validate. 3. Deploy.',
        'methodology': 'CNN-based classifier trained on medical imaging datasets.',
        'expected_outcomes': 'A validated model with >90% accuracy.'
    }, headers={'Authorization': f'Bearer {token}'})
    test('TC-B25 AI Analyze Proposal', r, 200,
         lambda d: 'completeness_score' in d.get('data', {}))

    # ── Proposals ─────────────────────────────────────────
    r = client.post('/api/proposals/', json={'title': 'Test Proposal'})
    test('TC-B26 Create Proposal No Auth', r, 401)

    r = client.post('/api/proposals/', json={
        'title': 'AI Drug Discovery', 'domain': 'Artificial Intelligence',
        'problem_statement': 'Drug discovery is slow and expensive.',
        'objectives': '1. Apply quantum algorithms. 2. Reduce simulation time.',
        'methodology': 'Variational Quantum Eigensolver.',
        'expected_outcomes': '10x speedup in molecular simulation.',
    }, headers={'Authorization': f'Bearer {token}'})
    d = test('TC-B27 Create Proposal', r, 201, lambda d: 'data' in d)
    pid = None
    if d.get('data'):
        pid = d['data'].get('id') or d['data'].get('proposal_id')

    if pid:
        r = client.get(f'/api/proposals/{pid}',
                       headers={'Authorization': f'Bearer {token}'})
        test('TC-B28 Get Proposal', r, 200)

        r = client.put(f'/api/proposals/{pid}',
                       json={'problem_statement': 'Drug discovery bottlenecks limit new therapies.'},
                       headers={'Authorization': f'Bearer {token}'})
        test('TC-B29 Update Proposal', r, 200)

        r = client.post(f'/api/proposals/{pid}/generate',
                        json={}, headers={'Authorization': f'Bearer {token}'})
        test('TC-B30 Generate Proposal Text', r, 200,
             lambda d: 'generated_text' in d.get('data', {}))

    # ── Dashboard ─────────────────────────────────────────
    r = client.get('/api/dashboard/stats',
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B31 Dashboard Stats', r, 200,
         lambda d: 'total_opportunities' in d.get('data', {}))

    r = client.get('/api/dashboard/recommended',
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B32 Dashboard Recommended', r, 200)

    r = client.get('/api/dashboard/upcoming-deadlines',
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B33 Dashboard Deadlines', r, 200)

    r = client.get('/api/dashboard/activity',
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B34 Dashboard Activity', r, 200)

    # ── Profile ───────────────────────────────────────────
    r = client.get('/api/profile/',
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B35 Profile Get', r, 200)

    r = client.put('/api/profile/',
                   json={'bio': 'AI Researcher', 'institution': 'BIET Davangere'},
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B36 Profile Update', r, 200)

    r = client.put('/api/profile/password',
                   json={'current_password': 'wrong', 'new_password': 'New@12345'},
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B37 Password Change Wrong', r, 400)

    r = client.put('/api/profile/password',
                   json={'current_password': 'Test@1234', 'new_password': 'New@12345'},
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B38 Password Change Valid', r, 200)

    # ── Notifications ─────────────────────────────────────
    r = client.get('/api/notifications/',
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B39 Notifications List', r, 200)

    r = client.get('/api/notifications/unread-count',
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B40 Notifications Unread Count', r, 200)

    # ── Admin (non-admin access) ──────────────────────────
    r = client.get('/api/admin/stats',
                   headers={'Authorization': f'Bearer {token}'})
    test('TC-B41 Admin Stats Non-Admin Forbidden', r, 403)

    # ── Error Handlers ────────────────────────────────────
    r = client.get('/api/nonexistent-route-xyz')
    test('TC-B42 404 Handler', r, 404)

    r = client.delete('/api/auth/login')
    test('TC-B43 405 Method Not Allowed', r, 405)

    # ── Delete proposal ───────────────────────────────────
    if pid:
        r = client.delete(f'/api/proposals/{pid}',
                          headers={'Authorization': f'Bearer {token}'})
        test('TC-B44 Delete Proposal', r, 204)

# ── Print Results ──────────────────────────────────────────────
passed_list = [x for x in results if x['pass']]
failed_list = [x for x in results if not x['pass']]

print('\n' + '=' * 60)
print(f'  BACKEND API TEST RESULTS')
print('=' * 60)
print(f'  PASSED: {len(passed_list)}/{len(results)}')
print(f'  FAILED: {len(failed_list)}/{len(results)}')
print('=' * 60)
for r2 in results:
    mark = 'PASS' if r2['pass'] else 'FAIL'
    print(f'  [{mark}] {r2["id"]:50s}  HTTP {r2["status"]}')
if failed_list:
    print('\nFAILED DETAILS:')
    for f in failed_list:
        print(f'  FAIL: {f["id"]} | HTTP {f["status"]} | {f["snippet"]}')
