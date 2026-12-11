# Agent rules for this repository

FairToy. Project docs are in `docs/`: start at `docs/README.md`.

## Before you write any code
1. Read `docs/problems.md`, `docs/architecture.md` and `docs/decisions.md`.
2. The API types are the Pydantic models in `backend/app/schemas.py`. After changing them:
   `python -m app.openapi` in `backend/`, then `npm run gen:api` in `frontend/`.

## Hard rules
- The finisher id for every query comes from the authenticated user, never from the URL,
  query string or body.
- Build only what is asked. No extra tests, endpoints, pages, abstractions, app containers,
  CI, migrations or deployment. Docker is used for PostgreSQL only (`docker-compose.yml`).
- Stack is fixed (`docs/tech-stack.md`). Don't add libraries without asking; note ideas in
  `docs/next-steps.md` instead.
- Tests cover only the critical paths (`docs/decisions.md` D13): `backend/tests/` (isolation, impact,
  case, domain, importer, security), Vitest unit tests of pure frontend rules in
  `frontend/src/**/*.test.ts`, and one Playwright test per major flow plus the axe
  accessibility scans in `frontend/e2e/`. Check numbers against `docs/data.md`.
- Respect the backend layers in `docs/architecture.md`: routes → services (tenant first) → repositories and domain.
  Read the supply tree only through `supply_paths`; only the importer writes it.
- Respect the frontend layers: `app → features → entities → shared`, any layer may use
  `design-system`. A feature never imports another feature; the design system stays generic.
  Every case change goes through `entities/case/actions.ts`.
- Do not commit secrets. Demo passwords for seeded users are fine and documented in the README.
- Record a new decision in `docs/decisions.md`: short, one line of why.
