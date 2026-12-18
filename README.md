# AI-Driven Framework for Research Funding Opportunity Discovery and Intelligent Proposal Development Assistance

A full-stack web application that helps researchers, students, and professors discover relevant funding opportunities and build professional grant proposals with AI assistance powered by **Google Gemini** and **TF-IDF / cosine similarity NLP**.

---

## Table of Contents

1. [Features](#features)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [Prerequisites](#prerequisites)
5. [Database Setup](#database-setup)
6. [Backend Setup](#backend-setup)
7. [Running the Application](#running-the-application)
8. [Environment Variables](#environment-variables)
9. [API Reference](#api-reference)
10. [Pages & Navigation](#pages--navigation)
11. [AI Features](#ai-features)
12. [Demo Credentials](#demo-credentials)
13. [Troubleshooting](#troubleshooting)

---

## Features

| Category | Feature |
|---|---|
| **Discovery** | Search & filter funding opportunities by domain, amount, eligibility, deadline |
| **AI Recommendations** | TF-IDF cosine similarity matching — real scores, never hardcoded |
| **Proposal Builder** | 5-step guided form with live AI quality score |
| **AI Generation** | Gemini-powered 9-section structured proposal generation |
| **Proposal Analyzer** | Completeness scoring, missing section detection, grammar hints |
| **Domain Classifier** | Automatic research domain classification from free text |
| **AI Chat** | Multi-turn Gemini assistant for proposal writing guidance |
| **Notifications** | Real-time deadline alerts and proposal status updates |
| **Admin Panel** | Full CRUD for users, funding opportunities, and proposals |
| **Responsive UI** | Navy-blue academic theme, works on desktop/tablet/mobile |

---

## Technology Stack

### Frontend
- **HTML5** · **CSS3** · **Vanilla JavaScript (ES2020)**
- No framework — pure modular JS with `utils.js`, `data.js`, `api.js`
- Bootstrap 5 icons via inline emoji; no external CSS dependencies

### Backend
- **Python 3.14** + **Flask 3.x**
- **SQLAlchemy** (ORM) + **Flask-Migrate** (Alembic migrations)
- **PyMySQL** (MySQL driver)
- **Flask-CORS** (cross-origin support)
- **PyJWT** (JSON Web Token authentication)

### AI / ML
- **Google Generative AI SDK** (`google-generativeai`) — Gemini 1.5 Flash
- **scikit-learn** — TF-IDF vectoriser + cosine similarity
- **NLTK** — punkt tokenizer (offline capable)
- **numpy**

### Database
- **MySQL 8.x** (or MariaDB 10.6+)

---

## Project Structure

```
research-funding-app/
│
├── index.html                  Landing page (hero, search, features, how it works)
├── register.html               User registration form
├── login.html                  Login form with forgot-password link
├── dashboard.html              Authenticated user dashboard (live stats + notifications)
├── opportunities.html          Funding opportunity listing + AI recommendation panel
├── proposal.html               5-step AI-assisted proposal builder
├── profile.html                User profile, interests, publications, settings
├── admin.html                  Admin panel (users / funding / proposals management)
│
├── css/
│   └── styles.css              Global stylesheet (~800 lines, CSS variables, responsive)
│
├── js/
│   ├── utils.js                Toast, Loader, Validator, Auth (JWT), Store (localStorage)
│   ├── data.js                 Sample data, renderOpportunityCards, formatAmount, deadlineBadge
│   └── api.js                  All API clients: AuthAPI, FundingAPI, ProposalAPI, DashboardAPI,
│                               ProfileAPI, AIApi, NotificationApi, AdminApi
│
└── backend/
    ├── run.py                  Flask entry point  (`python run.py`)
    ├── requirements.txt        Python dependencies
    ├── .env.example            Template for environment variables
    ├── db_config.py            MySQL connection URL builder from env vars
    ├── schema.sql              Full MySQL DDL (tables, indexes, fulltext)
    ├── seed.py                 Sample data seeder (12 funding opportunities, 1 demo user)
    ├── README_DB.md            MySQL-specific setup guide
    │
    └── app/
        ├── __init__.py         Flask app factory (registers all 8 blueprints)
        │
        ├── models/
        │   ├── __init__.py     Exports all models + SavedOpportunity alias
        │   ├── user.py         users table (user_id PK, role, research_domain, is_active)
        │   ├── funding.py      funding_opportunities table (funding_id, funding_amount, application_deadline)
        │   ├── proposal.py     research_proposals table (+ property aliases for frontend compat)
        │   ├── saved.py        saved_funding table (SavedFunding, funding_id FK)
        │   └── notification.py notifications table
        │
        ├── routes/
        │   ├── __init__.py     Exports all 8 blueprints
        │   ├── auth.py         POST /register  POST /login  POST /logout  GET /me
        │   ├── funding.py      GET/POST /funding  GET /<id>  POST /<id>/save  DELETE /<id>/save
        │   ├── proposals.py    CRUD + POST /<id>/submit  POST /<id>/generate  GET /<id>/export-text
        │   ├── dashboard.py    stats / recommended / upcoming-deadlines / activity / check-deadlines
        │   ├── profile.py      GET/PUT /profile  PUT /profile/password  DELETE /profile
        │   ├── notifications.py list / unread-count / mark-read / mark-all-read / delete
        │   ├── ai.py           status / generate-proposal / recommend / analyze-proposal / classify-domain / chat
        │   └── admin.py        platform stats, user CRUD, funding CRUD, proposal status update
        │
        ├── services/
        │   └── ai_service.py   Gemini + TF-IDF recommender + analyzer + classifier + chat + scorer
        │
        └── utils/
            ├── jwt_helper.py   login_required, roles_required, generate_token, decode_token
            ├── validators.py   required_fields, sanitise_string/float/int, validate_role, etc.
            ├── errors.py       Flask error handlers (400, 401, 403, 404, 405, 500)
            └── responses.py    ok(), created(), error(), no_content(), paginated()
```

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Python | 3.11+ | 3.14 tested |
| MySQL | 8.0+ | or MariaDB 10.6+ |
| Node.js | Not required | No build step |

---

## Database Setup

### 1. Create the database

```sql
CREATE DATABASE research_funding_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'rfp_user'@'localhost' IDENTIFIED BY 'yourpassword';
GRANT ALL PRIVILEGES ON research_funding_db.* TO 'rfp_user'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Apply the schema

```bash
cd research-funding-app/backend
mysql -u rfp_user -p research_funding_db < schema.sql
```

### 3. Seed sample data

```bash
python seed.py
```

This creates:
- **12 funding opportunities** across AI, Biotech, Healthcare, Climate, etc.
- **1 demo admin user**: `anika.sharma@biet.edu.in` / `Demo@1234`

For full details see [`README_DB.md`](backend/README_DB.md).

---

## Backend Setup

### 1. Install dependencies

```bash
cd research-funding-app/backend
pip install -r requirements.txt
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your values (see [Environment Variables](#environment-variables)).

### 3. (Optional) Run database migrations

If you prefer Flask-Migrate instead of `schema.sql`:

```bash
flask db init
flask db migrate -m "initial"
flask db upgrade
```

---

## Running the Application

### Start the Flask backend

```bash
cd research-funding-app/backend
python run.py
```

Flask starts at **http://localhost:5000**

### Open the frontend

Open any HTML page directly in your browser — no build step needed:

```
research-funding-app/index.html          → Landing page
research-funding-app/login.html          → Login
research-funding-app/dashboard.html      → Dashboard (requires login)
```

Or serve with any static file server:

```bash
# Python built-in server
cd research-funding-app
python -m http.server 8080
# → http://localhost:8080
```

> **Offline mode**: All pages work without the backend using sample data. API calls fall back gracefully with informational toasts.

---

## Environment Variables

Create `backend/.env` based on `backend/.env.example`:

```env
# ── Flask ──────────────────────────────────────────────────────
SECRET_KEY=your-secret-key-change-this
FLASK_ENV=development
FLASK_DEBUG=1

# ── Database ───────────────────────────────────────────────────
DB_HOST=localhost
DB_PORT=3306
DB_NAME=research_funding_db
DB_USER=rfp_user
DB_PASSWORD=yourpassword

# ── JWT ────────────────────────────────────────────────────────
JWT_SECRET_KEY=your-jwt-secret-change-this
JWT_EXPIRY_HOURS=24

# ── Google Gemini AI ───────────────────────────────────────────
# Get your key at: https://aistudio.google.com/app/apikey
GEMINI_API_KEY=your-gemini-api-key-here
GEMINI_MODEL=gemini-1.5-flash

# ── AI Rate Limiting ───────────────────────────────────────────
AI_RATE_LIMIT=10

# ── CORS ───────────────────────────────────────────────────────
CORS_ORIGINS=http://localhost:8080,http://127.0.0.1:8080
```

> If `GEMINI_API_KEY` is not set, all AI features fall back to template-based generation — the app still works fully.

---

## API Reference

All endpoints are prefixed with `/api`. Authentication uses `Authorization: Bearer <token>`.

### Authentication — `/api/auth`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | No | Register new user |
| POST | `/auth/login` | No | Login and receive JWT |
| POST | `/auth/logout` | Yes | Invalidate session |
| GET | `/auth/me` | Yes | Get current user info |

### Funding Opportunities — `/api/funding`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/funding/` | No | List opportunities (paginated, filterable) |
| GET | `/funding/<id>` | No | Get single opportunity detail |
| POST | `/funding/<id>/save` | Yes | Save opportunity |
| DELETE | `/funding/<id>/save` | Yes | Unsave opportunity |
| GET | `/funding/saved` | Yes | List user's saved opportunities |
| GET | `/funding/domains` | No | List unique research domains |

**Query parameters for `/funding/`:**
`q`, `domain`, `min_amount`, `max_amount`, `eligibility`, `status`, `country`, `page`, `per_page`

### Proposals — `/api/proposals`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/proposals/` | Yes | List user's proposals |
| POST | `/proposals/` | Yes | Create new proposal |
| GET | `/proposals/<id>` | Yes | Get full proposal |
| PUT | `/proposals/<id>` | Yes | Update proposal |
| DELETE | `/proposals/<id>` | Yes | Delete proposal |
| POST | `/proposals/<id>/submit` | Yes | Submit proposal |
| POST | `/proposals/<id>/generate` | Yes | Generate AI proposal text |
| GET | `/proposals/<id>/export-text` | Yes | Download as `.txt` file |

### Dashboard — `/api/dashboard`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/dashboard/stats` | Yes | Counts (opportunities, saved, proposals, deadlines) |
| GET | `/dashboard/recommended` | Yes | AI-matched funding recommendations |
| GET | `/dashboard/upcoming-deadlines` | Yes | Deadlines within next 90 days |
| GET | `/dashboard/activity` | Yes | Recent proposals and saves |
| POST | `/dashboard/check-deadlines` | Yes | Auto-create deadline notifications |

### Profile — `/api/profile`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/profile/` | Yes | Get user profile |
| PUT | `/profile/` | Yes | Update profile |
| PUT | `/profile/password` | Yes | Change password |
| DELETE | `/profile/` | Yes | Delete account |

### AI — `/api/ai`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/ai/status` | No | Check which AI features are available |
| POST | `/ai/generate-proposal` | Yes | Generate full proposal text (Gemini) |
| POST | `/ai/recommend` | Yes | TF-IDF funding recommendations |
| POST | `/ai/analyze-proposal` | Yes | Completeness + grammar analysis |
| POST | `/ai/classify-domain` | Yes | Classify research domain from text |
| POST | `/ai/chat` | Yes | Multi-turn AI chat assistant |

### Notifications — `/api/notifications`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/notifications/` | Yes | List notifications |
| GET | `/notifications/unread-count` | Yes | Count of unread notifications |
| PUT | `/notifications/<id>/read` | Yes | Mark one as read |
| PUT | `/notifications/read-all` | Yes | Mark all as read |
| DELETE | `/notifications/<id>` | Yes | Delete notification |

### Admin — `/api/admin` *(role: admin only)*

| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/stats` | Platform-wide statistics |
| GET | `/admin/users` | List all users (filterable) |
| PUT | `/admin/users/<id>` | Update user (role, active status) |
| DELETE | `/admin/users/<id>` | Deactivate user |
| GET | `/admin/funding` | List all funding (all statuses) |
| POST | `/admin/funding` | Create funding opportunity |
| PUT | `/admin/funding/<id>` | Update funding opportunity |
| DELETE | `/admin/funding/<id>` | Delete funding opportunity |
| GET | `/admin/proposals` | List all proposals |
| PUT | `/admin/proposals/<id>/status` | Update proposal status |

---

## Pages & Navigation

| Page | File | Auth Required | Description |
|---|---|---|---|
| Landing | `index.html` | No | Hero, search, features, how it works, about, contact |
| Register | `register.html` | No | Account creation form |
| Login | `login.html` | No | Email/password login + forgot password |
| Dashboard | `dashboard.html` | Yes* | Stats, recommendations, activity, notifications |
| Opportunities | `opportunities.html` | No | Search/filter/browse funding |
| Proposal Builder | `proposal.html` | Yes* | 5-step form + AI generation |
| Profile | `profile.html` | Yes* | Personal info, institution, interests, publications, settings |
| Admin | `admin.html` | Admin only | User/funding/proposal management |

\* Pages show sample data when not authenticated or backend is offline.

---

## AI Features

### 1. Proposal Generation (Gemini)
Generates a 9-section professional proposal:
1. Executive Summary
2. Research Background & Significance
3. Problem Statement
4. Research Objectives
5. Methodology
6. Expected Outcomes & Impact
7. Timeline
8. Budget Justification
9. Conclusion

**Fallback**: Structured template when Gemini API key is not configured.

### 2. Funding Recommendations (TF-IDF + Cosine Similarity)
- Vectorises user's research description + all funding opportunity texts
- Computes real cosine similarity scores (0–100%)
- Returns ranked results with match percentages — **no hardcoded scores**

### 3. Proposal Analyzer
- Completeness score (0–100) based on section presence and length
- Missing section detection
- Grammar and writing tips via Gemini
- Eligibility reminders from matched funding

### 4. Research Domain Classifier
- Keyword density scoring across 12 research domains
- TF-IDF fallback for text classification
- Returns ranked domain list with confidence percentages

### 5. AI Chat Assistant
- Multi-turn conversation via Gemini 1.5 Flash
- Contextualised to research funding and proposal writing
- Rule-based fallback when Gemini is unavailable

---

## Demo Credentials

| Field | Value |
|---|---|
| Email | `anika.sharma@biet.edu.in` |
| Password | `Demo@1234` |
| Role | `professor` (admin privileges enabled in seed) |

Create additional users via the Register page.

---

## Troubleshooting

### "Cannot reach the server" toast on every page
Flask is not running. Start with:
```bash
cd research-funding-app/backend && python run.py
```
Pages will still work with sample data.

### MySQL connection refused
Check that MySQL is running and `.env` credentials match:
```bash
mysql -u rfp_user -p research_funding_db
```

### Gemini API not responding
- Verify `GEMINI_API_KEY` is set in `.env`
- Check quota at https://aistudio.google.com
- The app falls back to template generation automatically

### NLTK data not found
Run once:
```python
import nltk
nltk.download('punkt')
nltk.download('punkt_tab')
```
Or set `NLTK_DATA` environment variable to your data directory.

### CORS errors in browser console
Add your frontend origin to `CORS_ORIGINS` in `.env`:
```env
CORS_ORIGINS=http://localhost:8080,http://127.0.0.1:5500
```

### "Only draft proposals can be submitted"
A proposal must be in `draft` status before submission. If you re-generate, the status stays `draft` until you explicitly click **Submit Proposal**.

---

## License

MIT License — free to use, modify, and distribute for academic and research purposes.

---

*Built as a Mini Project — AI-Driven Framework for Research Funding Opportunity Discovery and Intelligent Proposal Development Assistance.*
