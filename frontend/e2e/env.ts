import path from "node:path";
import { fileURLToPath } from "node:url";

export const API_PORT = 8001;
export const WEB_PORT = 5174;
export const BACKEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../backend");
/** The backend's virtualenv from the README (`python -m venv .venv` in backend/). */
export const PYTHON = path.join(
  BACKEND_DIR,
  ".venv",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
export const E2E_DB_URL =
  process.env.FAIRTOY_E2E_DB_URL ?? "postgresql+psycopg://fairtoy:fairtoy@localhost:5432/fairtoy_e2e";
