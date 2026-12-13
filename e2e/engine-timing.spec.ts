// The owner's first real post after the Phase 4 upgrade, with the PRODUCTION timings: this spec starts
// its own production server (port 3125) without the test-only fast scheduler settings, on a fresh
// database created at v5 and migrated by the app on first use, with the fake model.
// (Dev mode runs the same check in dev-mode.spec.ts.)
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import path from "node:path";
import { test } from "@playwright/test";
import { E2E_CONTEXT_TOKENS, FAKE_MODEL_PORT } from "../playwright.config";
import { realPostGetsItsReaction } from "./support/production-timing";

const PORT = 3125;
let server: ChildProcess | null = null;

function dbFile() {
  const runDir = process.env.E2E_RUN_DIR;
  if (!runDir) throw new Error("E2E_RUN_DIR is not set");
  return path.join(runDir, "timing.sqlite");
}

test.beforeAll(async () => {
  test.setTimeout(90_000);
  const made = spawnSync(process.execPath, ["--import", "./tests/support/register.mjs", "e2e/support/make-v5-database.mts", dbFile()], { stdio: "inherit" });
  if (made.status !== 0) throw new Error("Could not create the v5 database.");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    EVOLUTION_ENGINE_DB_PATH: dbFile(),
    EVOLUTION_AI_PROVIDER: "local",
    LOCAL_AI_BASE_URL: `http://127.0.0.1:${FAKE_MODEL_PORT}/v1`,
    LOCAL_AI_MODEL: "fake-e2e-model",
    LOCAL_AI_CONTEXT_TOKENS: String(E2E_CONTEXT_TOKENS),
    LOCAL_AI_TIMEOUT_MS: "20000",
    LOCAL_AI_API_KEY: "",
    ANTHROPIC_API_KEY: "",
    OPENAI_API_KEY: "",
    GEMINI_API_KEY: "",
  };
  // The real timings: whatever the test runner's own environment says, never the fast ones.
  delete env.EVOLUTION_ENGINE_TICK_MS;
  delete env.EVOLUTION_ENGINE_REACTION_DELAY_MS;
  delete env.EVOLUTION_ENGINE_SCHEDULER;
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(PORT)], { env, stdio: "ignore" });
  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      if ((await fetch(`http://127.0.0.1:${PORT}/api/console/status`)).ok) break;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline) throw new Error("The production-timing server did not start.");
    await new Promise((r) => setTimeout(r, 500));
  }
});

test.afterAll(() => {
  server?.kill();
});

test("a real post on a freshly migrated database gets its reaction with the production timings", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await realPostGetsItsReaction(page, `http://127.0.0.1:${PORT}`, dbFile());
});
