import { spawnSync } from "node:child_process";

import { BACKEND_DIR, E2E_DB_URL, PYTHON } from "./env";

/** Fresh demo data before every run. */
export default function globalSetup() {
  const run = spawnSync(PYTHON, ["-m", "app.importer", "--demo"], {
    cwd: BACKEND_DIR,
    env: { ...process.env, FAIRTOY_DB_URL: E2E_DB_URL },
    encoding: "utf-8",
  });
  if (run.status !== 0) {
    throw new Error(`Seeding fairtoy_e2e failed. Is Postgres up (docker compose up -d)?\n${run.stderr || run.error}`);
  }
}
