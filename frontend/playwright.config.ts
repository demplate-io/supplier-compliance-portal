import { defineConfig, devices } from "@playwright/test";

import { API_PORT, BACKEND_DIR, E2E_DB_URL, PYTHON, WEB_PORT } from "./e2e/env";

/** Own API (:8001), web (:5174) and database, so dev servers are untouched. Flows share data: one worker. */
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    baseURL: `http://localhost:${WEB_PORT}`,
  },
  webServer: [
    {
      command: `"${PYTHON}" -m uvicorn app.main:app --port ${API_PORT}`,
      cwd: BACKEND_DIR,
      url: `http://localhost:${API_PORT}/openapi.json`,
      env: { FAIRTOY_DB_URL: E2E_DB_URL, FAIRTOY_CORS_ORIGINS: `http://localhost:${WEB_PORT}` },
      reuseExistingServer: false,
    },
    {
      // --bypass-lock: Vite refuses a second dev server for the same project otherwise.
      command: `npx vite --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${WEB_PORT}`,
      env: { VITE_API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
    },
  ],
});
