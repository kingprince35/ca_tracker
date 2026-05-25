# CA Tracker

A full-stack compliance management system built for Indian Chartered Accountant firms.
Manage clients, track GST/TDS/IT filings, assign tasks, handle client queries, and get AI-powered insights — all in one place.

---

## Features

| Category | Features |
|---|---|
| **Compliance** | Track GST, TDS, Income Tax, ROC, Audit filings with due dates and status |
| **Clients** | Full client database with PAN, GSTIN, business type, compliance health score |
| **Tasks** | Assign and track internal tasks with priority and due dates |
| **Queries** | Client query management with AI-suggested replies |
| **Documents** | Secure per-client document upload and download |
| **Team** | Add staff members, assign clients, reset passwords |
| **AI Chat** | Context-aware chat assistant with live firm data |
| **Daily Briefing** | AI morning summary of overdue filings and tasks |
| **Penalty Calculator** | Calculate exact GST / TDS / IT / ROC late filing penalties |
| **Health Score** | 0–100 compliance health score per client (grades A/B/C/D) |
| **Email Reminders** | Send email notifications for overdue/upcoming filings |
| **Notice Explainer** | Paste any government notice — get a plain-English explanation |
| **Super Admin** | Platform-level panel to manage multiple CA firms |
| **Audit Log** | Full activity trail for all changes |
| **Excel Export** | Export compliance and client data to .xlsx |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Python 3.11+, FastAPI, SQLAlchemy, Alembic |
| **Database** | PostgreSQL 14+ |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS |
| **AI** | Groq API (llama-3.3-70b / llama-3.1-8b) |
| **Auth** | JWT (python-jose), bcrypt |

---

## How to Transfer This Project to Another Laptop

There are **two ways** to move the project. Pick whichever is easier for you.

---

### WAY 1 — Copy via USB / Pen Drive (Easiest, No Internet Needed)

**On your current laptop (this laptop):**

1. Open `backend\.env` in Notepad — write down or photo these values:
   - `DATABASE_URL` (your DB password)
   - `SECRET_KEY`
   - `GROQ_API_KEY`
   - `SMTP_USERNAME`, `SMTP_PASSWORD`, `EMAIL_FROM` (if you set email)

2. Copy the **entire `ca-tracker` folder** to a USB drive
   - You can **skip** `backend\venv\` folder (very large, will be recreated)
   - You can **skip** `frontend\node_modules\` folder (very large, will be recreated)

3. Paste the folder on the new laptop (e.g. `D:\Prince\ca-tracker`)

---

### WAY 2 — Copy via Git / GitHub (Recommended for Teams)

**On your current laptop — push to GitHub:**

```
cd ca-tracker
git add .
git commit -m "full project"
git remote add origin https://github.com/YOUR-USERNAME/ca-tracker.git
git push -u origin main
```

**On the new laptop — pull from GitHub:**

```
git clone https://github.com/YOUR-USERNAME/ca-tracker.git
cd ca-tracker
```

> The `.env` files are NOT in Git (they contain secrets). You will create them fresh on the new laptop using the steps below.

---

## Step-by-Step Setup on the New Laptop

### STEP 1 — Install These 3 Software (One Time Only)

Install all three before doing anything else.

#### A. Python 3.11 or 3.12
- Download: [python.org/downloads](https://www.python.org/downloads/)
- **IMPORTANT on Windows:** During install, tick the checkbox **"Add Python to PATH"**
- After install, open Command Prompt and verify:
  ```
  python --version
  ```
  Should show: `Python 3.11.x` or `Python 3.12.x`

#### B. Node.js (LTS version)
- Download: [nodejs.org](https://nodejs.org/) → click the **LTS** button
- After install, verify:
  ```
  node --version
  npm --version
  ```

#### C. PostgreSQL 16
- Download: [postgresql.org/download/windows](https://www.postgresql.org/download/windows/)
- During install:
  - Set a password for the `postgres` user — **remember this password**
  - Keep the default port `5432`
  - Install **pgAdmin** when asked (tick the checkbox)
- After install, open **pgAdmin** to confirm it works

---

### STEP 2 — Create the Database

1. Open **pgAdmin** (search in Start menu)
2. Click **Servers** → **PostgreSQL** → enter your postgres password
3. Right-click **Databases** → **Create** → **Database**
4. Name it exactly: `ca_tracker` → click **Save**

---

### STEP 3 — Set Up the Backend

Open **Command Prompt** (press `Win + R` → type `cmd` → Enter).

Navigate to the backend folder:
```
cd D:\Prince\ca-tracker\backend
```
*(Change the path if you pasted the folder somewhere else)*

**Create a virtual environment:**
```
python -m venv venv
```

**Activate it:**
```
venv\Scripts\activate
```
You will see `(venv)` appear at the start of your prompt. This means it is working.

**Install all Python packages:**
```
pip install -r requirements.txt
```
This will take 2–3 minutes. Wait for it to finish.

**Create the .env file:**
```
copy .env.example .env
```

**Open the .env file in Notepad:**
```
notepad .env
```

Fill in these values (use the same values from your original laptop):

```
DATABASE_URL=postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/ca_tracker
SECRET_KEY=paste_the_same_secret_key_from_your_old_laptop
GROQ_API_KEY=paste_your_groq_api_key_here
```

> **If your PostgreSQL password has special characters:**
> Replace `@` with `%40`, `#` with `%23`, `%` with `%25`
> Example: password `root@123` → write `root%40123` in the URL

Save and close Notepad.

**Create all database tables:**
```
alembic upgrade head
```
Should show: `Running upgrade ... -> ...` with no errors.

**Create the Super Admin account:**
```
python scripts/create_super_admin.py
```
Enter your email and password when asked. Write these down.

**Start the backend:**
```
python -m uvicorn app.main:app --reload --port 8000
```
You should see: `Uvicorn running on http://0.0.0.0:8000`

**Leave this Command Prompt window open.**

---

### STEP 4 — Set Up the Frontend

Open a **second Command Prompt window** (keep the first one running).

Navigate to the frontend folder:
```
cd D:\Prince\ca-tracker\frontend
```

**Create the .env file:**
```
copy .env.example .env
```

The default content is already correct — no changes needed:
```
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

**Install Node packages:**
```
npm install
```
This will take 1–2 minutes.

**Start the frontend:**
```
npm run dev
```
You should see: `Local: http://localhost:5173/`

**Leave this Command Prompt window open too.**

---

### STEP 5 — Open the App

Open any browser and go to:

**http://localhost:5173**

Log in with the Super Admin email and password you set in Step 3.

From the **Super Admin** panel → create your first CA firm → create a Firm Admin account → log in as that Firm Admin.

---

### STEP 6 — Load Demo Data (Optional)

Open a **third Command Prompt**, go to backend folder, activate venv:
```
cd D:\Prince\ca-tracker\backend
venv\Scripts\activate
python scripts/seed_demo.py
```

This creates 10 demo clients, 20 compliance records, 12 tasks, 5 queries, and these login accounts:

| Role | Email | Password |
|---|---|---|
| Staff | rahul.sharma@demo.com | Demo@1234 |
| Staff | priya.mehta@demo.com | Demo@1234 |
| Staff | amit.desai@demo.com | Demo@1234 |
| Client | suresh.patel@demo.com | Demo@1234 |

---

## Every Day — How to Start the App

You need to run **two commands** every time you want to use the app.

**Terminal 1 — Start Backend:**
```
cd D:\Prince\ca-tracker\backend
venv\Scripts\activate
python -m uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — Start Frontend:**
```
cd D:\Prince\ca-tracker\frontend
npm run dev
```

Then open browser → **http://localhost:5173**

---

## Configuring Email (Gmail — Recommended)

To send compliance reminder emails to clients:

1. Enable 2-Step Verification on Gmail: [myaccount.google.com/security](https://myaccount.google.com/security)
2. Create App Password: [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) → type any name → click Create → copy the 16-character password
3. Open `backend\.env` and fill in:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=yourname@gmail.com
SMTP_PASSWORD=abcdefghijklmnop
EMAIL_FROM=yourname@gmail.com
EMAIL_FROM_NAME=CA Tracker
```

> Paste the App Password **without spaces** (Google shows it with spaces like `abcd efgh ijkl mnop` — remove the spaces)

4. Restart the backend → go to **Compliance** page → click **Send Email Reminders**

---

## Getting a Free Groq API Key (for AI Features)

1. Go to [console.groq.com](https://console.groq.com)
2. Sign up (free, no credit card needed)
3. Click **API Keys** → **Create API Key** → copy it
4. Paste in `backend\.env` as `GROQ_API_KEY=your_key_here`
5. Restart the backend

---

## Troubleshooting

**`(venv)` does not appear after activation**
Run: `venv\Scripts\activate` — make sure you are inside the `backend` folder first.

**`python` is not recognized**
Python was not added to PATH during install. Reinstall Python and tick "Add Python to PATH".

**`pip install` fails with errors**
Make sure `(venv)` is shown in your prompt. If not, activate the venv first.

**`alembic upgrade head` fails — "could not connect to server"**
PostgreSQL is not running. Open **Services** in Windows → find **postgresql-x64-16** → click Start.

**`alembic upgrade head` fails — "password authentication failed"**
Wrong password in `DATABASE_URL` in `.env`. Double-check it matches your pgAdmin password.

**`alembic upgrade head` fails — special character in password**
URL-encode the password: `@` → `%40`, `#` → `%23`, `%` → `%25`

**Backend starts but frontend shows errors / blank page**
Check `ALLOWED_ORIGINS` in `backend/.env` includes `http://localhost:5173`

**`npm install` takes too long or fails**
Check internet connection. Try: `npm install --legacy-peer-deps`

**AI features show "not configured"**
`GROQ_API_KEY` is missing in `.env`. Add it and restart the backend.

**Email shows "Authentication failed"**
- For Gmail: use App Password (not your real Gmail password), remove spaces from the password
- For Outlook company email: company IT may block SMTP — use Gmail instead

---

## Project Structure

```
ca-tracker/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/    # All API route handlers
│   │   ├── core/                # Config, JWT helpers
│   │   ├── db/                  # Database session
│   │   ├── models/              # Database models
│   │   ├── schemas/             # Request/response schemas
│   │   └── services/            # Email, audit log
│   ├── alembic/                 # Database migrations
│   ├── scripts/                 # create_super_admin, seed_demo, etc.
│   ├── uploads/                 # Client documents (not in Git)
│   ├── .env                     # Your secrets — DO NOT share this file
│   ├── .env.example             # Safe template — copy this to create .env
│   └── requirements.txt         # Python packages
├── frontend/
│   ├── src/
│   │   ├── components/          # UI components, AI chat widget
│   │   ├── context/             # Auth (login state, roles)
│   │   ├── pages/               # All pages
│   │   └── services/            # API calls (api.ts)
│   ├── .env                     # Frontend config — DO NOT share
│   ├── .env.example             # Safe template
│   └── package.json             # Node packages
├── .gitignore
└── README.md
```

---

## User Roles

| Role | What they can do |
|---|---|
| **super_admin** | Manage all firms on the platform, create new firms |
| **firm_admin** | Full access within their firm — clients, compliance, team, audit log |
| **staff** | Clients, compliance, tasks, queries, documents (no team management) |
| **client** | View their own compliance status and raise queries only |

---

## Useful Scripts

Run these from inside the `backend/` folder with `(venv)` active.

| Command | What it does |
|---|---|
| `python scripts/create_super_admin.py` | Create the Super Admin account (run once on setup) |
| `python scripts/reset_password.py` | Reset any user's password by email |
| `python scripts/seed_demo.py` | Load demo data (clients, compliance, tasks, queries) |
| `python scripts/clear_demo.py` | Remove all demo data |
| `alembic upgrade head` | Create/update database tables |

---

## Quick Checklist for New Laptop Setup

Copy this and tick each item as you go:

```
INSTALL (one time):
[ ] Python 3.11 or 3.12 installed — "Add to PATH" ticked during install
[ ] Node.js LTS installed
[ ] PostgreSQL 16 installed — remember the postgres password

DATABASE:
[ ] Opened pgAdmin and created database named: ca_tracker

BACKEND:
[ ] Opened CMD, went to backend folder
[ ] Ran: python -m venv venv
[ ] Ran: venv\Scripts\activate  (see (venv) in prompt)
[ ] Ran: pip install -r requirements.txt
[ ] Ran: copy .env.example .env
[ ] Opened .env in Notepad and filled in DATABASE_URL, SECRET_KEY, GROQ_API_KEY
[ ] Ran: alembic upgrade head  (no errors)
[ ] Ran: python scripts/create_super_admin.py  (wrote down email + password)
[ ] Ran: python -m uvicorn app.main:app --reload --port 8000  (running)

FRONTEND:
[ ] Opened second CMD, went to frontend folder
[ ] Ran: copy .env.example .env
[ ] Ran: npm install
[ ] Ran: npm run dev  (running)

DONE:
[ ] Opened http://localhost:5173 in browser
[ ] Logged in as Super Admin
[ ] Created first CA Firm from Super Admin panel
```
