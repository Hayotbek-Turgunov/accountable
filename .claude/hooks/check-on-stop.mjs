// Stop hook: run `npm run check:quick` when the agent finishes a turn and send a failure back to it.
//
// It blocks at most once per turn. Claude Code sets stop_hook_active when the agent is already
// continuing because of a Stop hook. In that case the check still runs, but a failure is only
// shown to the user as a warning and the agent is allowed to stop, so this can never loop.
//
// The check is skipped when nothing has changed since the last passing run, so turns that only
// answer a question don't pay for the whole suite.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";

const MAX_OUTPUT_LINES = 150;
const TIMEOUT_MS = 9 * 60 * 1000;

const input = JSON.parse(readFileSync(0, "utf8"));
const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();

function git(...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

// A fingerprint of the working tree: the commit, every change to tracked files, and untracked files.
function fingerprint() {
  const hash = createHash("sha256");
  hash.update(git("rev-parse", "HEAD"));
  hash.update(git("diff", "HEAD"));
  for (const file of git("ls-files", "-o", "--exclude-standard").split("\n").filter(Boolean)) {
    hash.update(file);
    hash.update(readFileSync(`${root}/${file}`));
  }
  return hash.digest("hex");
}

const stampPath = git("rev-parse", "--path-format=absolute", "--git-path", "check-quick-stamp").trim();
const current = fingerprint();
if (existsSync(stampPath) && readFileSync(stampPath, "utf8") === current) process.exit(0);

const run = spawnSync("npm", ["run", "check:quick"], {
  cwd: root,
  encoding: "utf8",
  env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
  maxBuffer: 256 * 1024 * 1024,
  timeout: TIMEOUT_MS,
});

if (run.status === 0) {
  writeFileSync(stampPath, current);
  process.exit(0);
}

const why = run.error ? `did not finish: ${run.error.message}` : `failed with exit code ${run.status}`;
const lines = stripVTControlCharacters(`${run.stdout ?? ""}${run.stderr ?? ""}`)
  .trimEnd()
  .split("\n");
const tail = lines.slice(-MAX_OUTPUT_LINES).join("\n");
const report = `npm run check:quick ${why}. Last ${Math.min(lines.length, MAX_OUTPUT_LINES)} lines:\n\n${tail}`;

if (input.stop_hook_active) {
  console.log(
    JSON.stringify({ systemMessage: `${report}\n\n(Not blocking again: the agent already got one chance to fix it.)` }),
  );
} else {
  console.log(
    JSON.stringify({
      decision: "block",
      reason: `${report}\n\nFix what failed, then finish. This hook will not block a second time.`,
    }),
  );
}
