import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";

// The tests run their own servers on their own ports and databases,
// so they never touch your data or a running `npm run dev`.
const API = 8100;
const WEB = 5180;
const EMPTY_API = 8101;
const EMPTY_WEB = 5181;

// The zone the test backends stamp records in, set explicitly so a TEAM_TIME_ZONE in your shell can't change it.
// Specs that compare dates with the pages use it too.
export const TEAM_TIME_ZONE = "America/New_York";

// Where global setup saves the local account's login: a browser storage state holding the token for both
// sites, and the token itself for the API helpers. They live in the system's temp folder, outside the project,
// so they are never committed and gitleaks has no token to find in the working tree.
const LOGIN_DIR = path.join(os.tmpdir(), "accountable-e2e");
export const STORAGE_STATE = path.join(LOGIN_DIR, "login.json");
export const TOKEN_FILE = path.join(LOGIN_DIR, "token.txt");
// Each site is a frontend with the backend behind it. The login is saved for each site's address.
export const SITES = [
  { api: `http://127.0.0.1:${API}`, web: `http://127.0.0.1:${WEB}` },
  { api: `http://127.0.0.1:${EMPTY_API}`, web: `http://127.0.0.1:${EMPTY_WEB}` },
];

function backend(port: number, db: string) {
  return {
    command: `uv run --directory backend uvicorn app.local:app --host 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/api/health`,
    env: { ACCOUNTABLE_DB: db, TEAM_TIME_ZONE },
    reuseExistingServer: false,
    timeout: 60_000,
  };
}

function frontend(port: number, apiPort: number) {
  return {
    command: `npm run dev --workspace frontend -- --port ${port} --bypass-lock`,
    url: `http://127.0.0.1:${port}`,
    env: { BACKEND_URL: `http://127.0.0.1:${apiPort}`, VITE_CACHE_DIR: `node_modules/.vite-e2e-${port}` },
    reuseExistingServer: false,
    timeout: 60_000,
  };
}

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  // CI also writes the HTML report to playwright-report/, which the workflow uploads when the run fails.
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${WEB}`,
    // Every test starts signed in as the local account. A spec that wants to start signed out says so.
    storageState: STORAGE_STATE,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    backend(API, "data/test-e2e.db"),
    frontend(WEB, API),
    backend(EMPTY_API, "data/test-e2e-empty.db"),
    frontend(EMPTY_WEB, EMPTY_API),
  ],
});

export const EMPTY_BASE_URL = `http://127.0.0.1:${EMPTY_WEB}`;
