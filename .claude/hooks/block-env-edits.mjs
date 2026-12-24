// PreToolUse hook: refuse any edit to a .env file.
// Covers the edit tools (Edit, MultiEdit, Write, NotebookEdit) by path, and Bash commands that
// obviously write to a .env file (redirects, tee, cp, mv, rm, sed -i and so on). The Bash check
// is a best-effort pattern match, not a shell parser. .env.example is allowed, like in .gitignore.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

function isEnvFile(path) {
  const name = basename(String(path)).toLowerCase();
  return name === ".env" || (name.startsWith(".env.") && name !== ".env.example");
}

const ENV_TOKEN = /(?:^|[\s"'=/])\.env(?:\.[\w-]+)?(?=$|[\s"';|&)<>])/i;
const WRITER = />|\b(?:tee|cp|mv|rm|touch|truncate|dd|install|ln|sed\s+-\S*i|perl\s+-\S*i)\b/;

function bashWritesEnv(command) {
  const cleaned = command
    .replace(/\.env\.example\b/gi, "")
    .replace(/\d*>&\d+/g, "")
    .replace(/\d*>>?\s*\/dev\/null/g, "");
  return ENV_TOKEN.test(cleaned) && WRITER.test(cleaned);
}

const { tool_name: tool, tool_input: args = {} } = JSON.parse(readFileSync(0, "utf8"));

let target = null;
if (tool === "Bash") {
  if (bashWritesEnv(String(args.command ?? ""))) target = "a .env file (Bash command)";
} else {
  const path = args.file_path ?? args.notebook_path;
  if (path && isEnvFile(path)) target = String(path);
}

if (target) {
  console.error(
    `Blocked: edits to .env are not allowed (${target}). It holds secrets and the user edits it by hand. ` +
      "Put new variables in .env.example and tell the user what to add to .env.",
  );
  process.exit(2);
}
