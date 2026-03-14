# Architecture

## Overview

The AI Hike Planner is a monorepo with a Next.js frontend and a FastAPI backend. The OpenAI API provides AI-powered hiking recommendations.

## Request Flow

```
Browser
  │
  ▼
Next.js (port 3000)
  │  /api/* rewrite
  ▼
FastAPI (port 8000)
  │
  ├── Routers     — HTTP interface, input validation
  ├── Services    — Business logic, AI calls
  └── Models      — Pydantic request/response schemas
        │
        ▼
  OpenAi Claude API
```

## Key Design Decisions

See `docs/decisions/` for Architecture Decision Records.

## Future Additions

- Authentication (NextAuth.js + FastAPI dependency)
- Database (PostgreSQL + SQLAlchemy)
- Background jobs for long AI calls
- Docker Compose for local dev parity
