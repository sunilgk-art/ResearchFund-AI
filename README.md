# ResearchFund AI — AI-Driven Research Funding Discovery & Proposal Development Platform

A full-stack web application built with **React (Vite)** and **Flask** that helps researchers, students, and professors discover relevant funding opportunities, track their academic publications, and build professional grant proposals with AI assistance powered by **Google Gemini** and **TF-IDF / cosine similarity NLP**.

---

## Table of Contents

1. [Features](#features)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [Prerequisites](#prerequisites)
5. [Quick Start (SQLite — Zero DB Setup)](#quick-start-sqlite--zero-db-setup)
6. [MySQL Database Setup (Optional)](#mysql-database-setup-optional)
7. [Running in VS Code](#running-in-vs-code)
8. [Environment Variables](#environment-variables)
9. [API Reference](#api-reference)
10. [Frontend Routes](#frontend-routes)
11. [Demo Credentials](#demo-credentials)
12. [Troubleshooting](#troubleshooting)

---

## Features

| Category | Feature |
|---|---|
| **Discovery** | Search & filter funding opportunities by domain, amount, eligibility, region, type, and saved status |
| **AI Recommendations** | TF-IDF + cosine similarity matching against your research description or profile |
| **Proposal Builder** | 5-step guided form with live quality score, itemized budget breakdown, and `.txt` export |
| **AI Generation** | Gemini-powered structured proposal generation (with built-in template fallback) |
| **Proposal Analyzer** | Completeness scoring, missing section detection, writing tips, and eligibility reminders |
| **Domain Classifier** | Automatic research domain classification from free text |
| **AI Chat Assistant** | Multi-turn assistant for proposal writing, funding, and methodology guidance |
| **My Publications** | Full CRUD for journal articles, conference papers, patents, DOIs, citations, and one-click citation copy |
| **Notifications** | In-app notification drawer for deadline alerts and proposal status updates |
| **Admin Panel** | Platform stats plus management for users, funding opportunities, and proposal statuses |

---

## Technology Stack

### Frontend (`frontend/`)
- **React 19** + **React Router 7**
- **Vite 6** (dev server on `http://localhost:5173` with `/api` proxy to `http://127.0.0.1:5000`)
- Custom responsive CSS (`src/styles/global.css`)

### Backend (`backend/`)
- **Python 3.11+** (3.14 tested) + **Flask 3.0**
- **SQLAlchemy** + **Flask-Migrate**
- **PyMySQL** (MySQL driver) + **SQLite fallback** (`backend/instance/rfp.db`)
- **Flask-CORS** + **PyJWT**

### AI / NLP
- **Google Generative AI SDK** (`google-generativeai`) — Gemini 1.5 Flash
- **scikit-learn** — TF-IDF vectoriser + cosine similarity
- **NLTK** + **numpy**

---

## Project Structure

```text
research-funding-app/
│
├── README.md
├── README_DB.md
│
├── frontend/                           React + Vite SPA
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js                  Dev server + /api proxy to localhost:5000
│   └── src/
│       ├── main.jsx
│       ├── App.jsx                     React Router routes
│       ├── styles/global.css
│       ├── services/api.js             Fetch API clients
│       ├── data/sampleData.js
│       ├── context/
│       │   ├── AuthContext.jsx
│       │   └── ToastContext.jsx
│       ├── components/
│       │   ├── AppShell.jsx
│       │   ├── NotificationsDrawer.jsx
│       │   ├── OpportunityCard.jsx
│       │   └── OpportunityModal.jsx
│       └── pages/
│           ├── LandingPage.jsx
│           ├── LoginPage.jsx
│           ├── RegisterPage.jsx
│           ├── DashboardPage.jsx
│           ├── OpportunitiesPage.jsx
│           ├── ProposalBuilderPage.jsx
│           ├── PublicationsPage.jsx
│           ├── ProfilePage.jsx
│           └── AdminPage.jsx
│
└── backend/                            Flask REST API
    ├── run.py                          Entry point (`python run.py`)
    ├── requirements.txt
    ├── .env.example
    ├── db_config.py                    MySQL / SQLite connection builder
    ├── schema.sql                      MySQL DDL (6 tables)
    ├── seed.py                         Sample data seeder
    ├── run_tests.py
    └── app/
        ├── __init__.py                 Flask app factory (registers 9 blueprints)
        ├── models/
        │   ├── user.py
        │   ├── funding.py
        │   ├── proposal.py
        │   ├── publication.py
        │   ├── saved.py
        │   └── notification.py
        ├── routes/
        │   ├── auth.py
        │   ├── funding.py
        │   ├── proposals.py
        │   ├── publications.py
        │   ├── dashboard.py
        │   ├── profile.py
        │   ├── notifications.py
        │   ├── ai.py
        │   └── admin.py
        ├── services/
        │   └── ai_service.py
        └── utils/
            ├── jwt_helper.py
            ├── validators.py
            ├── errors.py
            └── responses.py
```

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Python | 3.11+ | Tested on Python 3.14 |
| Node.js & npm | 18+ | Required for React (`frontend/`) |
| MySQL | 8.0+ | Optional — SQLite is used automatically if MySQL is not configured |

---

## Quick Start (SQLite — Zero DB Setup)

When `backend/.env` is omitted (or `DB_HOST` and `DB_PASSWORD` are left blank), the backend automatically creates and uses a local SQLite database at `backend/instance/rfp.db`.

### 1. Start the Backend (Terminal 1)

```powershell
cd backend
pip install -r requirements.txt
python seed.py          # optional: seeds sample opportunities and demo user
python run.py
```

Backend runs at **`http://localhost:5000`**. Verify at `http://localhost:5000/api/health`.

### 2. Start the React Frontend (Terminal 2)

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs at **`http://localhost:5173`**.

---

## MySQL Database Setup (Optional)

1. Create the database and user in MySQL:
   ```sql
   CREATE DATABASE research_funding_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'rfp_user'@'localhost' IDENTIFIED BY 'yourpassword';
   GRANT ALL PRIVILEGES ON research_funding_db.* TO 'rfp_user'@'localhost';
   FLUSH PRIVILEGES;
   ```
2. Apply the schema and seed data:
   ```bash
   mysql -u rfp_user -p research_funding_db < backend/schema.sql
   cd backend && python seed.py
   ```
3. Configure `backend/.env` with your MySQL credentials (see [Environment Variables](#environment-variables) and [README_DB.md](README_DB.md)).

---

## Running in VS Code

1. Open the `research-funding-app` folder in VS Code (**File → Open Folder…**).
2. Open Terminal 1 (`Ctrl + ~`) and run:
   ```powershell
   cd backend
   python run.py
   ```
3. Click **`+`** in the Terminal panel to open Terminal 2 and run:
   ```powershell
   cd frontend
   npm run dev
   ```
4. Open **`http://localhost:5173`** in your browser.

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` when configuring MySQL or Gemini AI:

```env
FLASK_APP=run.py
FLASK_ENV=development
SECRET_KEY=change-me-to-a-long-random-secret-key

# Leave DB_HOST and DB_PASSWORD blank for SQLite fallback
DB_HOST=
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=research_funding_db

JWT_SECRET_KEY=change-me-to-another-long-secret-key
JWT_EXPIRY_HOURS=24

CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# Optional: Google Gemini API key (falls back to template engine if unset)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-1.5-flash
AI_RATE_LIMIT=20
```

---

## API Reference

All endpoints are prefixed with `/api`. Protected routes require `Authorization: Bearer <token>`.

| Group | Prefix | Endpoints |
|---|---|---|
| Health | `/api/health` | `GET /` |
| Auth | `/api/auth` | `POST /register`, `POST /login`, `POST /logout`, `GET /me` |
| Funding | `/api/funding` | `GET /`, `GET /<id>`, `POST /<id>/save`, `DELETE /<id>/save`, `GET /saved`, `GET /domains` |
| Proposals | `/api/proposals` | `GET /`, `POST /`, `GET /<id>`, `PUT /<id>`, `DELETE /<id>`, `POST /<id>/submit`, `POST /<id>/generate`, `GET /<id>/export-text` |
| Publications | `/api/publications` | `GET /`, `POST /`, `PUT /<id>`, `DELETE /<id>` |
| Dashboard | `/api/dashboard` | `GET /stats`, `GET /recommended`, `GET /upcoming-deadlines`, `GET /activity`, `POST /check-deadlines` |
| Profile | `/api/profile` | `GET /`, `PUT /`, `PUT /password`, `DELETE /` |
| Notifications | `/api/notifications` | `GET /`, `GET /unread-count`, `PUT /<id>/read`, `PUT /read-all`, `DELETE /<id>` |
| AI | `/api/ai` | `GET /status`, `POST /generate-proposal`, `POST /recommend`, `POST /analyze-proposal`, `POST /classify-domain`, `POST /chat` |
| Admin | `/api/admin` | `GET /stats`, `GET/PUT/DELETE /users`, `GET/POST/PUT/DELETE /funding`, `GET /proposals`, `PUT /proposals/<id>/status` |

---

## Frontend Routes

| Route | Page | Description |
|---|---|---|
| `/` | Landing | Hero, quick search, features overview |
| `/login` | Login | Email/password login + demo auto-fill |
| `/register` | Register | 3-step registration wizard |
| `/dashboard` | Dashboard | Stats, recommendations, deadlines, proposals, activity |
| `/opportunities` | Opportunities | Search, multi-filter, saved view, TF-IDF AI matching |
| `/proposals` | Proposal Builder | 5-step form, AI generator, analyzer, domain classifier, AI chat |
| `/publications` | My Publications | Add, edit, search, filter, copy citation, manage publications |
| `/profile` | My Profile | Academic profile, publications tab, password & account settings |
| `/admin` | Admin Panel | Admin-only user, funding, and proposal management |

---

## Demo Credentials

- **Seed script (`backend/seed.py`) default user:** `anika.sharma@biet.edu.in` / `Demo@1234`
- **Local SQLite demo profile (`LoginPage`):** `santoshkc@bietdvg.edu` / `Santosh@18`

---

## Troubleshooting

- **"Cannot reach the server"**: Ensure `python run.py` is running on port `5000` and Vite is running on port `5173` (which proxies `/api` to `http://127.0.0.1:5000`).
- **Port already in use**: Close any existing `python run.py` or `npm run dev` terminal before restarting.
- **Gemini AI unavailable**: If `GEMINI_API_KEY` is not set in `backend/.env`, proposal generation and chat automatically use the built-in template and TF-IDF engines.
- **NLTK data missing**: Run `python -c "import nltk; nltk.download('punkt'); nltk.download('punkt_tab'); nltk.download('stopwords')"` once.
