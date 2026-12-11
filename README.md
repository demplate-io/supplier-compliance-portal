# FairToy

Flag a supplier for child labor and see which toys it hits, why, and what to do next.

## Run

You need Docker Desktop (running), Python 3.11+ and Node 20.19+.

1. From the repo root: `npm run dev`
2. Open http://localhost:5173
3. Log in as `fin-001`, password `fairtoy`

| User | Data |
|---|---|
| `fin-001` | Demo case: three suppliers flagged, toys in every stage |
| `fin-002` … `fin-008` | Clean: nothing flagged yet |

Ctrl+C stops it.

## Docs

- [Development](docs/development.md): other users, tests, scripts
- [Problems we solve](docs/problems.md)
- [Architecture](docs/architecture.md)
- [Tech stack](docs/tech-stack.md)
- [Decisions](docs/decisions.md)
- [The data](docs/data.md)
- [Next steps](docs/next-steps.md)