# Database Setup Guide — Research Funding App

> **Stack:** Python 3.x · Flask · SQLAlchemy · MySQL 8.x · PyMySQL

---

## Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| MySQL Server | 8.0 + | Community edition is free |
| Python | 3.9 + | 3.14 tested |
| pip packages | — | see `requirements.txt` |

---

## 1 — Install Python dependencies

```bash
cd backend
pip install -r requirements.txt
```

Key packages added for MySQL support:

| Package | Purpose |
|---------|---------|
| `PyMySQL` | Pure-Python MySQL driver (no native client needed) |
| `cryptography` | Required by PyMySQL for `caching_sha2_password` auth |
| `SQLAlchemy` | ORM |
| `Flask-Migrate` | Alembic-based migration wrapper |

---

## 2 — Create the MySQL database

Log in to MySQL as root (or any user with `CREATE` privilege):

```sql
-- Create the database
CREATE DATABASE IF NOT EXISTS research_funding_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Create a dedicated app user (recommended)
CREATE USER IF NOT EXISTS 'rfapp'@'localhost' IDENTIFIED BY 'StrongPassword123!';
GRANT ALL PRIVILEGES ON research_funding_db.* TO 'rfapp'@'localhost';
FLUSH PRIVILEGES;
```

---

## 3 — Run the DDL schema

```bash
mysql -u rfapp -p research_funding_db < backend/schema.sql
```

This creates five tables:

| Table | Description |
|-------|-------------|
| `users` | Registered users |
| `funding_opportunities` | Research grant listings |
| `research_proposals` | Proposals written by users |
| `saved_funding` | User ↔ funding bookmarks |
| `notifications` | In-app notifications |

---

## 4 — Configure environment variables

Copy the template and fill in your credentials:

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```ini
# Flask
FLASK_ENV=development
SECRET_KEY=change-me-to-a-random-32-char-string

# JWT
JWT_SECRET_KEY=another-random-secret

# MySQL connection
DB_HOST=localhost
DB_PORT=3306
DB_USER=rfapp
DB_PASSWORD=StrongPassword123!
DB_NAME=research_funding_db
```

> **Never commit `.env` to version control.** It is already listed in `.gitignore`.

---

## 5 — Seed sample data

```bash
cd backend
python seed.py
```

Expected output:

```
✅  Seeded 12 funding opportunities.
✅  Demo user created.
✅  Sample proposals and saved opportunities created.

🎉  Database seeded successfully!
    Demo login → email: anika.sharma@biet.edu.in  |  password: Demo@1234
```

---

## 6 — Start the Flask server

```bash
cd backend
python run.py
```

Verify the server is connected to MySQL:

```bash
curl http://localhost:5000/api/health
```

Expected response:

```json
{
  "status": "ok",
  "database": "mysql",
  "db_connected": true
}
```

---

## 7 — Open the frontend

Open any HTML file in a browser directly, or serve from the project root:

```bash
# Python built-in server (from project root)
python -m http.server 8080
```

Then visit: `http://localhost:8080`

> **API base URL:** The frontend's `js/api.js` defaults to `http://localhost:5000/api`.
> Change `API_BASE_URL` in that file if your Flask server runs on a different port.

---

## Database schema overview

```
users
├── user_id (PK)
├── full_name, email, password_hash
├── phone, role (student|researcher|professor|admin)
├── institution, department, research_domain
├── interests, bio, orcid, website
└── is_active, created_at, updated_at

funding_opportunities
├── funding_id (PK)
├── title, organization, description
├── research_domain, funding_amount, currency
├── eligibility, application_deadline, application_link
├── country, opp_type, tags, status
└── created_at

research_proposals
├── proposal_id (PK)
├── user_id (FK → users), funding_id (FK → funding_opportunities)
├── research_title, research_domain, pi_name, institution
├── problem_statement, objectives, research_questions
├── methodology, expected_outcomes, literature_review
├── estimated_budget, currency, budget_breakdown, budget_justification
├── start_date, end_date, notes
├── generated_content, proposal_status, ai_score
└── created_at, updated_at, submitted_at

saved_funding
├── id (PK)
├── user_id (FK → users)
├── funding_id (FK → funding_opportunities)
└── saved_at

notifications
├── notification_id (PK)
├── user_id (FK → users)
├── message, notification_type, is_read
└── created_at
```

---

## Running migrations (after model changes)

```bash
cd backend

# Initialise (first time only — already done)
flask db init

# Generate a new migration after editing models
flask db migrate -m "describe your change"

# Apply to the database
flask db upgrade
```

---

## Resetting the database (development)

```bash
mysql -u rfapp -p -e "DROP DATABASE research_funding_db; CREATE DATABASE research_funding_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u rfapp -p research_funding_db < backend/schema.sql
cd backend && python seed.py
```

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `ModuleNotFoundError: No module named 'pymysql'` | `pip install PyMySQL cryptography` |
| `Authentication plugin 'caching_sha2_password' cannot be loaded` | Install `cryptography` package |
| `Access denied for user 'rfapp'@'localhost'` | Recheck `.env` credentials; run `FLUSH PRIVILEGES` in MySQL |
| `Unknown database 'research_funding_db'` | Run step 2 (CREATE DATABASE) |
| `Table 'users' doesn't exist` | Run step 3 (schema.sql) |
| `IntegrityError: Duplicate entry` | Seed already ran; safe to ignore or run with `--reset` flag |
| `Lost connection to MySQL server` | Increase `wait_timeout` in MySQL or use `pool_recycle=280` (already set in `db_config.py`) |
| Flask returns `"db_connected": false` | Check `.env` values, MySQL service is running, firewall allows port 3306 |
