// `npm run dev`: Postgres, API and web app, on any OS. Extra args go to backend/dev.py.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const BACKEND = path.join(ROOT, "backend");
const FRONTEND = path.join(ROOT, "frontend");
const WINDOWS = process.platform === "win32";
const API_PORT = Number(process.env.FAIRTOY_API_PORT ?? 8000);
const WEB_PORT = Number(process.env.FAIRTOY_WEB_PORT ?? 5173);
const API = `http://localhost:${API_PORT}/openapi.json`;

const portFree = (port) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host: "localhost", autoSelectFamily: true });
    socket.setTimeout(1000);
    socket.once("connect", () => (socket.destroy(), resolve(false)));
    socket.once("timeout", () => (socket.destroy(), resolve(true)));
    socket.once("error", () => resolve(true));
  });

function findPython() {
  const candidates = [["python3"], ["python"], ...(WINDOWS ? [["py", "-3"]] : [])];
  for (const [cmd, ...args] of candidates) {
    const r = spawnSync(cmd, [...args, "-c", "import sys; print(sys.version_info >= (3, 11))"], { encoding: "utf8" });
    if (r.status === 0 && r.stdout.trim() === "True") return [cmd, ...args];
  }
  return null;
}

const children = [];
let stopping = false;

function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    if (WINDOWS) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else child.kill("SIGINT");
  }
  process.exit(code);
}

/** npm is a .cmd on Windows: run it through the shell, as one command line. */
const viaShell = (cmd) => WINDOWS && cmd === "npm";

function start(name, cmd, args, cwd, env = {}) {
  const shell = viaShell(cmd);
  const child = spawn(shell ? [cmd, ...args].join(" ") : cmd, shell ? [] : args, {
    cwd,
    stdio: "inherit",
    shell,
    env: { ...process.env, ...env },
  });
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(`\n${name} stopped${code ? ` (exit ${code})` : ""}. Stopping the rest.`);
      stopAll(code ?? 1);
    }
  });
  children.push(child);
  return child;
}

async function waitForApi(seconds = 600) {
  for (let i = 0; i < seconds; i++) {
    if (stopping) return false;
    try {
      if ((await fetch(API)).ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

const python = findPython();
if (!python) {
  console.error("Python 3.11 or newer isn't on PATH (tried python3, python" + (WINDOWS ? ", py -3" : "") + ").");
  process.exit(1);
}
for (const [port, what] of [
  [API_PORT, "the API"],
  [WEB_PORT, "the web app"],
]) {
  if (!(await portFree(port))) {
    console.error(`Port ${port} (${what}) is already in use: FairToy is probably running already. Stop it first.`);
    process.exit(1);
  }
}
process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

const [py, ...pyArgs] = python;
start("Backend", py, [...pyArgs, "dev.py", "--port", String(API_PORT), ...process.argv.slice(2)], BACKEND);

if (!existsSync(path.join(FRONTEND, "node_modules"))) {
  console.log("\n==> Frontend: npm install (first run only)");
  const r = spawnSync("npm install", { cwd: FRONTEND, stdio: "inherit", shell: true });
  if (r.status !== 0) stopAll(r.status ?? 1);
}

if (await waitForApi()) {
  console.log(
    `\n==> Web app on http://localhost:${WEB_PORT} (log in as fin-001, password fairtoy). Ctrl+C stops everything.`,
  );
  // A second copy needs Vite's --bypass-lock.
  const extra = WEB_PORT === 5173 ? [] : ["--port", String(WEB_PORT), "--bypass-lock"];
  start("Frontend", "npm", ["run", "dev", "--", ...extra], FRONTEND, { VITE_API_URL: `http://localhost:${API_PORT}` });
} else if (!stopping) {
  console.error(`The API didn't come up on :${API_PORT}. Stopping.`);
  stopAll(1);
}
