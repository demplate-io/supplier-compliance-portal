# Architecture

```
React (Vite) ──HTTP/JSON──▶ FastAPI ──SQLAlchemy──▶ PostgreSQL
   frontend/                  backend/                (Docker)
```

## Repo
- `backend/` (FastAPI), `frontend/` (React), `data/` (the CSVs, unchanged). Docker runs only Postgres.

## Data
- The importer checks the CSVs, fails loudly when an assumption breaks, and prints what it merged and dropped.
- **Shared:** suppliers, factories, parts, part sources. Stored once.
- **Per finisher:** toys, bill of materials, flags, users, sessions. Keyed by `finisher_id`.
- **`supply_paths`:** toy → part → source → supplier → factory, flattened.
  - Built by the importer. Read-only for the app.
  - Indexed by (finisher, toy) and (finisher, supplier).

## Backend layers
```
backend/app/
  main.py          create_app(): CORS, routers, error handlers
  core/            config, db session, password hashing, Tenant, NotFound/Conflict
  api/             routes (thin), deps.py (token → Tenant), errors.py (→ 404/409)
  schemas.py       Pydantic models: the API contract
  services/        use cases: take `tenant` first, return schemas
  repositories/    read queries, filtered by the tenant first
  domain/          pure rules (status, exposure). No database
  models.py        SQLAlchemy tables
  importer/        CSVs → database. The only writer of the supply tree
```
- Routes call one service. Services raise `NotFound`/`Conflict`, never `HTTPException`.
- Repositories return rows; services turn them into schemas.

## Isolation
- The finisher id comes from the token. Never from the URL or body.
- Another finisher's toy, part or supplier → `404`.

## Frontend layers
- `app/`: entry, routes, layouts (top bar, case header frame).
- `auth/`: token, session, sign-in page.
- `entities/`: data and rules, no screens. `toy`, `supplier`, `impact`, `case`.
  - `case/rules.ts`: what a toy needs next. `case/actions.ts`: every change to the case. Both pure and tested.
  - Each entity owns its query keys.
  - `model.ts`: types and named values (`Phase`, `Answer`, `HaltStatus`, `ToyStatus`…).
- `features/`: one folder per screen or flow. `case-queue`, `case-header`, `resolved`, `catalogue`, `flag-supplier`.
- `shared/`: HTTP client, generated API types, formatting, `routes.ts` (every in-app URL).
- `design-system/`: generic UI only. Knows nothing about toys, suppliers or the case.
- Imports go one way: `app → features → entities → shared`. Any layer may use `design-system`.
- A feature never imports another feature. What two features share moves down to `entities`.
- TanStack Query holds server data. Pages never call `fetch`.
- The case (halts, recalls, sources, stages) is saved through `/api/case`, one per finisher (D11).

## API types
- Pydantic models → `backend/openapi.json` → `frontend/src/shared/api.d.ts`.
- One definition, both sides.

## Screens
- **Shell:** icon rail with the logo; a header with the finisher, the view tabs with counts, and the actions (D21).
- **Queue:** toys that need a decision, one at a time: list on the left, decision in the middle.
- **In progress:** every decision made; record each stage as it happens (D17). Activity on the right.
- **Resolved:** a tab of In progress. Every stage closed: what was done, by whom, its activity, Reopen.
- **Toys catalogue:** KPI tiles, then every toy with its status and full trace. Any clean source can be flagged from a toy.
- **Flag a supplier:** always in the header. Other screens open the dialog through `entities/supplier/flag-dialog.ts`, so they never import the feature.
