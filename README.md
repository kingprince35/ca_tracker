# CA Firm Tracker

A web application for Chartered Accountant firms to manage clients, track compliance filings, assign tasks, and handle client queries.

## Features

- **Client Management** — Store PAN, GSTIN, business type, contact details for all clients
- **Compliance Tracker** — Track GST, TDS, Income Tax, ROC, Audit filings with due dates and status
- **Task Management** — Create and assign tasks to staff with priority and due date tracking
- **Client Queries** — Clients raise queries; staff reply and resolve them
- **Document Storage** — Upload and manage client documents (PDF, Excel, Word, etc.)
- **Dashboard** — Upcoming deadlines, overdue alerts, and key metrics at a glance
- **Role-Based Access** — Firm Admin, Staff, and Client roles with separate permissions
- **Activity Log** — Audit trail of all actions taken in the system
- **Excel Export** — Export compliance and client data to Excel

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TypeScript + Tailwind CSS |
| Backend | FastAPI (Python) + SQLAlchemy ORM |
| Database | PostgreSQL |
| Auth | JWT tokens (python-jose) + bcrypt password hashing |
| Migrations | Alembic |

## Project Structure

```
ca-tracker/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/   # auth, clients, compliance, tasks, queries, documents, export
│   │   ├── core/               # config, security (JWT + bcrypt)
│   │   ├── db/                 # SQLAlchemy session
│   │   ├── models/             # ORM models
│   │   ├── schemas/            # Pydantic request/response schemas
│   │   ├── services/           # audit logging
│   │   └── main.py             # FastAPI app entry point
│   ├── alembic/                # Database migrations
│   ├── scripts/
│   │   ├── create_admin.py     # First-time setup script
│   │   └── reset_password.py   # Reset a user's password
│   ├── .env                    # Environment variables (not committed)
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/         # Reusable UI components and layout
    │   ├── context/            # AuthContext (JWT + user state)
    │   ├── pages/              # Dashboard, Clients, Compliance, Tasks, etc.
    │   └── services/           # Axios API client
    └── .env                    # VITE_API_BASE_URL
```

## Local Setup

### Prerequisites

- Python 3.10+
- Node.js 18+
- PostgreSQL running locally

### 1. Clone and set up the backend

```bash
cd backend

# Create and activate virtual environment
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # Linux/Mac

# Install dependencies
pip install -r requirements.txt
```

### 2. Configure environment variables

Create `backend/.env`:

```env
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/ca_tracker
SECRET_KEY=your-secret-key-min-32-chars
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
ENVIRONMENT=development
ALLOWED_ORIGINS=http://localhost:5173
UPLOAD_DIR=uploads
MAX_UPLOAD_SIZE_MB=10
```

> **Note:** If your PostgreSQL password contains special characters like `@`, encode them:
> `@` → `%40`, `#` → `%23`, `%` → `%25`
> Example: password `root@123` becomes `root%40123` in the URL,
> but in `alembic.ini` use `%%40` because `%` is a special character in `.ini` files.

Create `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

### 3. Set up the database

```bash
# From backend/ directory with venv active

# Generate migration files from models
alembic revision --autogenerate -m "initial"

# Apply migrations (creates all tables)
alembic upgrade head
```

### 4. Create the first admin user

```bash
python scripts/create_admin.py
```

This prompts for firm name, admin name, email, and password. Run only once.

### 5. Start the backend

```bash
python -m uvicorn app.main:app --reload --port 8000
```

API docs available at: `http://localhost:8000/api/docs`

### 6. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

App available at: `http://localhost:5173`

## User Roles

| Role | Permissions |
|---|---|
| **Firm Admin** | Full access — manage clients, staff, compliance, tasks, queries, documents, audit log |
| **Staff** | View and update assigned clients, compliance, tasks; manage queries and documents |
| **Client** | View own compliance filings and documents; raise and view own queries |

## Common Issues & Fixes

### `bcrypt` version conflict with `passlib`
Install the compatible version:
```bash
pip install bcrypt==4.0.1
```

### Wrong `jose` package installed
The project needs `python-jose`, not `jose`:
```bash
pip uninstall jose -y
pip install python-jose[cryptography]
```

### `email-validator` missing
```bash
pip install "pydantic[email]"
```

### Reset a user's password
```bash
python scripts/reset_password.py
```

### Alembic `KeyError: 'url'`
The `alembic.ini` must have `sqlalchemy.url` set, or `DATABASE_URL` must be in `backend/.env`. The `alembic/env.py` reads `.env` automatically.

## API Overview

| Endpoint | Description |
|---|---|
| `POST /api/v1/auth/login` | Login, returns JWT token |
| `GET /api/v1/clients` | List clients (paginated) |
| `GET /api/v1/compliance` | List compliance records |
| `GET /api/v1/tasks` | List tasks |
| `GET /api/v1/queries` | List client queries |
| `GET /api/v1/documents/{client_id}` | List documents for a client |
| `GET /api/v1/dashboard/stats` | Dashboard metrics |
| `GET /api/v1/export/compliance/excel` | Download compliance as Excel |
| `GET /api/v1/audit` | Activity log (admin only) |

Full interactive docs: `http://localhost:8000/api/docs`
