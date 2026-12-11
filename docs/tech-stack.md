# Tech stack

| Piece | Choice | Why |
|---|---|---|
| API | Python, FastAPI | Typed, fast to write, OpenAPI for free. |
| Models | Pydantic | One schema for validation and API types. |
| Database access | SQLAlchemy 2 | Plain SQL when needed, typed models. |
| Config | pydantic-settings | Typed `FAIRTOY_*` env vars, `.env` support. |
| Database | PostgreSQL | Relational data, joins, solid indexes. |
| Local DB | Docker Compose | One command, database only. |
| Auth | Bearer token in the DB, stdlib hashing | Simple, revocable, no extra library. |
| Frontend | React, TypeScript | Common, typed, easy to hire for. |
| Build | Vite | Fast dev server. FastAPI already is the server, so no Next.js. |
| Server state | TanStack Query | Caching, loading, refetch after a flag. |
| Routing | React Router | Standard, small. |
| Styling | Tailwind, own design system | Tokens in one file, no UI kit lock-in. |
| API types | openapi-typescript, openapi-fetch | Types generated from the backend. |
| Tests | pytest, Vitest, Playwright, axe | Backend rules, frontend rules, main flows, a11y. |
| Lint, types | ruff, mypy | One style, checked types in `backend/app`. |
