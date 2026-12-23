// Runs before `npm run dev`: installs what's missing and checks the ports.
// Plain Node with no dependencies, so it works before `npm install` has run.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";

function run(command, args, help) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: isWindows });
  if (result.error || result.status !== 0) {
    console.error(`\n${help}\n`);
    process.exit(1);
  }
}

function portIsFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "127.0.0.1");
  });
}

if (!existsSync(path.join(root, "node_modules"))) {
  console.log("Installing the npm packages. The first run needs an internet connection.");
  run("npm", ["install"], "npm install failed. Check your internet connection and try again.");
}

run(
  "uv",
  ["sync", "--quiet"],
  "uv sync failed. Check that uv is installed (https://docs.astral.sh/uv/) and, on the first run, that you're online.",
);

for (const port of [8000, 5173]) {
  if (!(await portIsFree(port))) {
    console.error(
      `\nPort ${port} is already in use. Accountable needs ports 8000 and 5173.\n` +
        "Close whatever is using it (perhaps another `npm run dev`) and try again.\n",
    );
    process.exit(1);
  }
}
