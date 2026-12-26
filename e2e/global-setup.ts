import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITES, STORAGE_STATE, TOKEN_FILE } from "../playwright.config";

// The local account, as in backend/app/local_auth.py.
const LOCAL_EMAIL = "local@accountable.test";
const LOCAL_PASSWORD = "local-password";

/** Signs in to one backend with the local account, the way the sign-in screen does, and returns its token. */
async function signIn(api: string): Promise<string> {
  const response = await fetch(`${api}/api/local/sign-in`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: LOCAL_EMAIL, password: LOCAL_PASSWORD }),
  });
  if (!response.ok) throw new Error(`Local sign-in at ${api} gave ${response.status}`);
  const data = (await response.json()) as { access_token: string };
  return data.access_token;
}

// Fresh sample data for the main suite, and an empty CRM for empty-crm.spec.ts. Then one login for each
// site, saved as a browser storage state so every test starts signed in, and as a plain token for the API helpers.
export default async function globalSetup() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const run = (script: string, db: string) =>
    execSync(`npm run ${script}`, { cwd: root, stdio: "inherit", env: { ...process.env, ACCOUNTABLE_DB: db } });
  run("seed", "data/test-e2e.db");
  run("empty", "data/test-e2e-empty.db");

  const origins = [];
  const tokens = [];
  for (const site of SITES) {
    const token = await signIn(site.api);
    tokens.push(token);
    // The key is the one frontend/src/auth/localSession.ts reads.
    origins.push({ origin: site.web, localStorage: [{ name: "accountable-local-token", value: token }] });
  }
  mkdirSync(path.dirname(STORAGE_STATE), { recursive: true });
  writeFileSync(STORAGE_STATE, JSON.stringify({ cookies: [], origins }));
  // Both backends sign with the same fixed local secret, so the first site's token works on either.
  writeFileSync(TOKEN_FILE, tokens[0]);
}
