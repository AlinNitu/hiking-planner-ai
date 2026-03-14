# AI Hike Planner — Claude Code Instructions

## Project Overview

An AI-assisted hiking trip planner MVP. Users describe a hike they want to do
and the app returns personalised recommendations (trail suggestions, weather
considerations, difficulty ratings).

**Stack:** Next.js 14 (App Router) + FastAPI + OpenAI API + Supabase
**Monorepo:** npm workspaces + Turborepo

## MVP Scope

### In scope
- Multi-page app: Landing, Planner, Results, Saved Hikes, Auth
- Hike planner form (location, difficulty, duration)
- Deterministic recommendation logic first; AI enrichment layered on top
- Supabase Auth (email/password) — sign up, log in, log out
- Save and retrieve hike plans per authenticated user (Supabase Postgres)
- Mobile-friendly responsive UI (Tailwind)
- REST API via FastAPI; Next.js calls it through `/api/*` rewrites

### Out of scope for MVP
- Turn-by-turn navigation or map rendering
- GPX file upload or download
- Gear list generation
- Social features (sharing, follows, comments)
- Multi-day or multi-leg trip planning

## Pages

| Page         | Route           | Description                              |
|--------------|-----------------|------------------------------------------|
| Landing      | `/`             | Hero + value prop, CTA to planner        |
| Planner      | `/plan`         | Hike input form                          |
| Results      | `/results`      | Recommendation output; save prompt       |
| Saved Hikes  | `/hikes`        | List of user's saved hike plans          |
| Auth         | `/auth`         | Sign up / log in / log out               |

## Directory Map

```
hiking-planner-ai/
├── apps/
│   ├── web/          Next.js 14 frontend (port 3000)
│   └── api/          FastAPI backend (port 8000)
├── packages/         Shared code (future)
├── docs/             Architecture docs + ADRs
└── .claude/skills/   Custom Claude Code skills
```

## Dev Setup

```bash
# 1. Install Python deps
cd apps/api
poetry config virtualenvs.in-project true
poetry install
cp .env.example .env   # fill in OPENAI_API_KEY, SUPABASE_URL,
                        # SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

# 2. Install JS deps (from repo root)
cd ../..
npm install
cp apps/web/.env.local.example apps/web/.env.local
# fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY

# 3. Start both servers in parallel
npm run dev            # uses Turborepo — starts Next.js + Uvicorn together

# Or individually:
cd apps/api && poetry run uvicorn app.main:app --reload --port 8000
cd apps/web && npm run dev    # Next.js on port 3000
```

## Ports

| Service               | URL                          |
|-----------------------|------------------------------|
| Next.js frontend      | http://localhost:3000        |
| FastAPI backend       | http://localhost:8000        |
| FastAPI Swagger UI    | http://localhost:8000/docs   |
| FastAPI Redoc         | http://localhost:8000/redoc  |

## Code Conventions

### Python (apps/api)
- **Formatter/linter:** Ruff (replaces Black + isort + Flake8) — run `poetry run ruff check . --fix`
- **Type checker:** Pyright (run `poetry run pyright`)
- **Tests:** pytest — run `poetry run pytest`
- All env vars via `app/config.py` (`pydantic-settings`) — never read `os.environ` directly
- No business logic in routers; routers call services

### TypeScript (apps/web)
- Strict mode enabled (`"strict": true` in tsconfig)
- No `any` types
- **Linter:** ESLint; **Formatter:** Prettier
- All API calls go through `src/lib/api-client.ts` — never call `fetch` directly in components
- Route handlers in `app/api/` are thin proxies only

### General
- **Commits:** Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`)
- **Branches:** `feature/`, `fix/`, `chore/`

## AI / LLM Integration

- Provider: OpenAI API
- API key: `OPENAI_API_KEY` in `apps/api/.env` — **never commit this file**
- AI logic lives in `apps/api/app/services/` — routers delegate to services

## Architecture Decisions

See `docs/decisions/` for Architecture Decision Records (ADRs).
