# Development

## Start
- `npm run dev` (repo root): API on :8000, app on :5173, any OS (D18).
- First run: starts Postgres in Docker, creates `backend/.venv`, imports `data/*.csv` with the demo case, installs the frontend.
- `npm run dev -- --reset`: re-import the CSVs and the demo case. Wipes flags and sessions.
- `npm run dev -- --clean`: re-import without the demo case.
- API docs: http://localhost:8000/docs

## Users
- `fin-001` … `fin-008`: one per finisher. `fin-001-b`: a second FIN-001 user.
- Password `fairtoy` for all.
- `fin-001` starts with the demo case ([data](data.md#demo-case)).

## Run one side
- API: `python dev.py` in `backend/` (`python3` on macOS). Same flags as above.
- App: `npm install`, then `npm run dev` in `frontend/`.

<details>
<summary>API by hand</summary>

```bash
docker compose up -d                 # PostgreSQL 16 on localhost:5432
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
python -m app.importer --demo        # loads ../data/*.csv, prints an import report
uvicorn app.main:app --reload --port 8000
```
</details>

## Tests
Only the critical paths (D13), checked against [the reference numbers](data.md#reference-numbers-used-in-tests).
- Backend: `pytest` in `backend/` with `.venv` active. Uses the `fairtoy_test` database.
  - `test_isolation.py`: another finisher's data is a 404; flags and prices stay per finisher; bad tokens are 401.
  - `test_impact.py`: the reference impact results and alternatives.
  - `test_case.py`: one versioned case per finisher; withdrawing a flag drops its halt.
  - `test_domain.py`: affected vs at risk, worst part wins, exposure.
  - `test_importer.py`: import counts, per-finisher BOMs, bad data fails before any write.
  - `test_security.py`: password hashing.
- Frontend: `npm test` in `frontend/`. Pure rules only, no servers.
  - `entities/case/actions.ts`: what each case step changes.
  - `entities/case/rules.ts`: what each toy needs next, on real toys from the CSVs.
  - `features/flag-supplier/rules.ts`: when the Flag button is blocked.
- End to end: `npx playwright install chromium` once, then `npm run e2e` in `frontend/`.
  - Starts its own API (:8001) and app (:5174) on the `fairtoy_e2e` database. Your dev setup is untouched.
  - One test per major flow, plus axe scans of every screen and keyboard-only runs.

## Lint and format
- Backend: `ruff check`, `ruff format`, `mypy` in `backend/`.
- Frontend: `npm run lint`, `npm run format` (`format:check` to verify) in `frontend/` (D20).

## After changing the API
- `python -m app.openapi` in `backend/`, then `npm run gen:api` in `frontend/` (D10).

## Check the isolation by hand
`TOY-0156` belongs to FIN-001 only. With FIN-004's token it is a 404:

```bash
TOKEN=$(curl -s localhost:8000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"fin-004","password":"fairtoy"}' | python -c 'import sys,json;print(json.load(sys.stdin)["token"])')
curl -i localhost:8000/api/toys/TOY-0156 -H "Authorization: Bearer $TOKEN"   # 404 {"detail":"Toy not found"}
```