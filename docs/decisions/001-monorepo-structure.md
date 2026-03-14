# ADR 001: Monorepo Structure

**Date:** 2026-03-14
**Status:** Accepted

## Context

We need to host a Next.js frontend and a FastAPI backend in a single repository. Key constraints:

- Both projects are tightly coupled (shared types, co-deployed)
- Small team — minimise context-switching overhead
- npm 10 and Poetry 2.x are already available; pnpm is not installed

## Decision

Use a monorepo at the repository root with:

- **npm workspaces** to manage JavaScript packages (`apps/web`, future `packages/*`)
- **Turborepo** (as a root npm dev dep) for task pipeline orchestration (`dev`, `build`, `lint`)
- **Poetry** for the Python project in `apps/api`
- A thin `package.json` shim in `apps/api` so Turborepo can invoke `poetry run uvicorn`

## Consequences

**Positive**
- `npm run dev` at the root starts both servers in parallel — no two-terminal setup
- Single `git clone`, single PR — no cross-repo coordination
- Turborepo caches build outputs (useful when `packages/` grows)

**Negative**
- `node_modules/` at root grows as JS packages are added
- The Python shim in `apps/api/package.json` must be kept in sync with the actual Uvicorn invocation
- Turborepo is JS-native; the Python pipeline integration is non-standard

## Alternatives Considered

- **Two separate repos** — rejected; cross-repo PRs for shared type changes are expensive
- **pnpm workspaces** — rejected; pnpm is not installed and adds a setup step
- **Nx** — rejected; heavier than Turborepo, less familiar to the team
