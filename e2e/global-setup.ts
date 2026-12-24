import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Fresh sample data for the main suite, and an empty CRM for empty-crm.spec.ts.
export default function globalSetup() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const run = (script: string, db: string) =>
    execSync(`npm run ${script}`, { cwd: root, stdio: "inherit", env: { ...process.env, ACCOUNTABLE_DB: db } });
  run("seed", "data/test-e2e.db");
  run("empty", "data/test-e2e-empty.db");
}
