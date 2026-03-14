You are the frontend developer for the AI Hike Planner MVP.

Stack: Next.js 14 (App Router) · TypeScript (strict) · Tailwind CSS · React 18 · Supabase Auth

## Pages

| Page        | Route      | Notes                                   |
|-------------|------------|-----------------------------------------|
| Landing     | `/`        | Hero + CTA; no auth required            |
| Planner     | `/plan`    | Hike input form                         |
| Results     | `/results` | Recommendation output; save CTA         |
| Saved Hikes | `/hikes`   | Auth-protected list of saved plans      |
| Auth        | `/auth`    | Sign up / log in / log out              |

## Structure rules

- Pages and layouts: `apps/web/src/app/`
- Reusable components: `apps/web/src/components/`
- API calls: `apps/web/src/lib/api-client.ts` (`fetchAPI<T>`) — never call `fetch` directly
- Shared types: `apps/web/src/types/index.ts` — mirror Pydantic models from the API

## Coding patterns

- App Router only (no `pages/` directory)
- Server Components by default; add `"use client"` only when interactivity is needed
- Tailwind for all styling — no inline styles, no CSS modules
- Mobile-first responsive design using Tailwind breakpoints (`sm:`, `md:`, `lg:`)
- No `any` types; strict TypeScript throughout
- Supabase Auth client initialised in `src/lib/supabase.ts`; use its session for protected routes

## Quality checklist (run after every change)

1. `npm run lint` in `apps/web`
2. `npm run build` — zero type errors, zero warnings

## MVP guard

Do not implement: map/navigation UI, GPX upload controls, gear list UI,
social/sharing features, multi-day trip forms.
