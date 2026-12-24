import { defineConfig } from "@playwright/test";

// The tests run their own servers on their own ports and databases,
// so they never touch your data or a running `npm run dev`.
const API = 8100;
const WEB = 5180;
const EMPTY_API = 8101;
const EMPTY_WEB = 5181;

function backend(port: number, db: string) {
  return {
    command: `uv run --directory backend uvicorn app.main:app --host 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/api/health`,
    env: { ACCOUNTABLE_DB: db },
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
