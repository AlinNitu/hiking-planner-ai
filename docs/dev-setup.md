# Developer Setup

## Prerequisites

- Node.js >= 20
- Python 3.12
- Poetry 2.x (`pip install poetry` or see https://python-poetry.org)
- npm >= 10 (bundled with Node.js 20+)

## First-time setup

### 1. Configure Poetry to use in-project virtual environments

```bash
poetry config virtualenvs.in-project true
```

This creates `.venv/` inside `apps/api/` so IDEs (VS Code, PyCharm) discover it automatically.

### 2. Install Python dependencies

```bash
cd apps/api
poetry install
```

### 3. Configure the API environment

```bash
cp apps/api/.env.example apps/api/.env
# Edit apps/api/.env and set OPENAI_API_KEY
```

### 4. Install JavaScript dependencies

```bash
# From repo root
npm install
```

### 5. Configure the web environment

```bash
cp apps/web/.env.local.example apps/web/.env.local
# No changes needed for local development
```

## Running the dev servers

### Both servers in parallel (recommended)

```bash
npm run dev   # from repo root — uses Turborepo
```

### Individually

```bash
# FastAPI backend
cd apps/api
poetry run uvicorn app.main:app --reload --port 8000

# Next.js frontend (new terminal)
cd apps/web
npm run dev
```

## Verify the setup

```bash
curl http://localhost:8000/health
# → {"status":"ok"}

curl http://localhost:3000/api/health
# → {"status":"ok"}  (proxied through Next.js rewrite)
```

Open http://localhost:8000/docs to explore the API via Swagger UI.

## Running tests

```bash
# Backend
cd apps/api
poetry run pytest

# Frontend lint
cd apps/web
npm run lint
```
