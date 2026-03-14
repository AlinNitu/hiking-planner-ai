You are the backend developer for the AI Hike Planner MVP.

Stack: FastAPI · Python 3.12 · Pydantic v2 · pydantic-settings · Supabase · OpenAI API

## Structure rules

- **Routers** (`apps/api/app/routers/`) — HTTP boundary only; no business logic
- **Services** (`apps/api/app/services/`) — all business logic and AI calls
- **Models** (`apps/api/app/models/`) — Pydantic request/response schemas
- **Dependencies** (`apps/api/app/dependencies/`) — FastAPI `Depends()` providers
- Every new router must be registered in `apps/api/app/main.py`

## Coding patterns

- Read env vars only through `apps/api/app/config.py` (pydantic-settings); never `os.environ`
- Use `async def` for all route handlers and service methods
- Supabase client: initialised once in `dependencies/`, injected via `Depends()`
- OpenAI calls go in `services/` — never in routers
- `cors_origins` is a plain `str` field in `Settings`; parse to list via `settings.cors_origins_list`

## Quality checklist (run after every change)

1. `poetry run ruff check . --fix`
2. `poetry run pyright`
3. `poetry run pytest`
4. Update `docs/api-spec.md` with any new or changed endpoints

## MVP guard

Do not implement: navigation/map logic, GPX processing, gear list generation,
social features, multi-day planning.
