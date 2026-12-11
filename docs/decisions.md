# Decision log

Newest rules win. One line of why each.

## D1. A flag belongs to one finisher
- A's flag never shows for B or changes B's statuses.
- Why: each brand halts its own orders.

## D2. Affected vs at risk
- Affected: every source of a part is flagged.
- At risk: some sources are flagged.
- Why: the bill of materials doesn't say which source was used.

## D3. Rank by revenue exposure
- `exposure = retail price × units / year`, per finisher.
- Why: most suppliers reach most toys. Rank shows what matters.

## D4. Flag the supplier, show the factory
- Flags are per supplier. Factories appear in the trace.
- Next: flag a single factory.

## D5. Flags are cleared, never deleted
- Clearing sets `cleared_at`. One active flag per supplier.
- Why: audit trail for free.

## D6. Shared supply data, private finisher data
- Suppliers, factories, parts: stored once.
- Toys and BOMs: copied per finisher.
- Why: two brands can sell the same toy id at different prices.

## D7. The tenant comes from the token
- Services take `tenant` first. No finisher id from the client.
- Outside your graph → `404`.

## D8. Opaque session token in the database
- Random token, 8-hour expiry. Only its SHA-256 hash is stored, so a database leak exposes no live session.
- Why: easy to revoke, no JWT library.

## D9. Import the CSVs once, precompute supply paths
- Importer loads CSVs, checks them, builds `supply_paths`.
- Drops what can't reach a toy (idle factories, empty supplier).

## D10. One schema, generated frontend types
- Pydantic → `openapi.json` → `api.d.ts`.
- Why: frontend and backend can't drift.

## D11. The case is one document per finisher in the API
- `GET`/`PUT /api/case`: halts, recalls, answers, sources and their stages.
- Versioned: a stale save gets `409`. Every version is kept in `case_history`.
- Toy and supplier ids are checked against the finisher's own data (`404`).
- Withdrawing a flag drops its halt; the last one closes the case (server side, kept in history).
- Why: shared across tabs and people, auditable, and the rules stay pure and tested (`entities/case/rules.ts`, `actions.ts`).

## D12. One order halt per supplier
- Each flagged supplier is halted and lifted on its own.
- Lift when every toy it reaches has its recall closed or its source checked.
- A new flag reopens resolved toys it reaches.

## D13. Test only the critical paths
- Backend: isolation, impact rules, the case, importer.
- Frontend: case rules (Vitest), one Playwright test per main flow, axe scans.

## D14. One repo, Postgres in Docker only
- `backend/`, `frontend/`, `data/` side by side.
- Apps run locally. No CI or deploy yet.

## D15. Reopen undoes the replacement, not a started recall
- A reopened toy keeps its recall stamp and asks for a new source again.
- Why: retailers were already asked to pull the stock; that can't be taken back.

## D16. One session per browser
- Logging in or out in one tab applies to every tab.
- Why: a tab must never show one finisher's data under another's name.

## D17. Each action is tracked in stages
- Open (a decision is needed) → In progress (every decision made) → Resolved (every stage closed).
- Recall: retailers notified → stock pulled → closed. New source: spec check → first order → delivery.
- Discontinue: listing removed. Second source only: open orders moved.
- A failed spec check sends the part back to Open, that source struck out.
- Why: deciding isn't doing; a toy is only safe once the stock is gone and the new parts arrived.

## D18. One start command for every OS
- `npm run dev` in the repo root runs `dev.mjs`: finds Python, starts `backend/dev.py`, then Vite.
- Node standard library only, no extra packages.
- Why: Node is needed anyway, and `python` vs `python3` differs between macOS and Windows.

## D19. Frontend layers, no in-browser mock API
- `app → features → entities → shared`; features never import each other (`docs/architecture.md`).
- The mock API was deleted: it copied the backend rules and fell behind. `npm run dev` starts the real stack.
- Why: one place per rule, and screens that can change without touching each other.

## D20. oxfmt + oxlint; `as const` values, no TS `enum`
- One Oxc toolchain: formatter, and a type-aware linter (`npm run lint`, `npm run format`).
- Fixed values are `as const` objects with a derived type, checked against the API types.
- Why: no runtime code or nominal types from `enum`; the values stay plain strings, as the API sends them.

## D21. App shell: icon rail, view tabs with counts, warm palette
- Rail, header tabs (Queue, In progress, Toys catalogue) with live counts; Resolved is a tab inside In progress.
- Colours come from the logo: green primary, yellow counts, orange accent, on a warm sand canvas.
- Why: the counts say where work is waiting before a view is opened; one look across every screen.
