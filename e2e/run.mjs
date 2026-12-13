// `npm run test:e2e`: builds the app, gives this run its own fresh temporary
// database folder, runs Playwright (which starts the app on 127.0.0.1:3123
// and the fake model server on 127.0.0.1:3124), then deletes the folder.
//
// Cleanup happens here, after Playwright has exited and stopped its servers,
// because Windows will not delete a database file that a server still holds
// open. Extra arguments are passed to Playwright, e.g.
// `npm run test:e2e -- --headed`. `--no-build` skips the build step. `--dev` (used by
// `npm run test:e2e:dev`) runs the dev-mode check instead: `next dev` in its own build folder,
// failing on hydration warnings and console errors, which only development builds report.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const devMode = args.includes("--dev");
const skipBuild = devMode || args.includes("--no-build");
const playwrightArgs = args.filter((arg) => arg !== "--no-build" && arg !== "--dev");

function run(script, scriptArgs, env = process.env) {
  const result = spawnSync(process.execPath, [path.join(root, script), ...scriptArgs], { cwd: root, env, stdio: "inherit" });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

if (!skipBuild) {
  console.log("Building the app for the end-to-end tests…");
  const status = run("node_modules/next/dist/bin/next", ["build"]);
  if (status !== 0) process.exit(status);
}

// Screenshots from the previous run are replaced, so the folder always matches this run.
const screenshots = path.join(root, ".e2e-artifacts", "screenshots");
if (!devMode) {
  rmSync(screenshots, { recursive: true, force: true });
  mkdirSync(screenshots, { recursive: true });
}

const runDir = mkdtempSync(path.join(tmpdir(), "ee-e2e-"));
console.log(`End-to-end database folder for this run: ${runDir}`);
let status = 1;
try {
  // Every run starts from a v5 database, as the owner's did, and the app migrates it on first use.
  const made = spawnSync(process.execPath, ["--import", "./tests/support/register.mjs", "e2e/support/make-v5-database.mts", path.join(runDir, "e2e.sqlite")], { cwd: root, stdio: "inherit" });
  if (made.status !== 0) throw new Error("Could not create the v5 database for this run.");
  status = run("node_modules/@playwright/test/cli.js", ["test", ...playwrightArgs], { ...process.env, E2E_RUN_DIR: runDir, ...(devMode ? { E2E_MODE: "dev" } : {}) });
} finally {
  try {
    rmSync(runDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
    console.log("Deleted the end-to-end database folder.");
  } catch (error) {
    console.error(`Could not delete ${runDir}: ${error instanceof Error ? error.message : error}`);
  }
}
process.exit(status);
