import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. Run them with `npm run test:e2e` (see e2e/run.mjs),
 * which creates a fresh temporary folder for this run's database and deletes
 * it afterwards. The app never touches the main or the shared test database
 * here, and its AI provider is the fake model server in e2e/support.
 */
const runDir = process.env.E2E_RUN_DIR ? path.resolve(process.env.E2E_RUN_DIR) : "";
if (!runDir || !runDir.startsWith(path.resolve(os.tmpdir()) + path.sep)) {
  throw new Error("Start the end-to-end tests with `npm run test:e2e`: it creates a fresh temporary database for the run.");
}

export const APP_PORT = 3123;
/** `npm run test:e2e:dev`: the app runs under `next dev` and only the dev-mode spec runs. */
const DEV_MODE = process.env.E2E_MODE === "dev";
export const FAKE_MODEL_PORT = 3124;
/** A small context window, so a long Lab message is refused; every other flow still fits. */
export const E2E_CONTEXT_TOKENS = 3072;

export default defineConfig({
  testDir: "./e2e",
  ...(DEV_MODE ? { testMatch: "dev-mode.spec.ts" } : { testIgnore: "dev-mode.spec.ts" }),
  outputDir: "./.e2e-artifacts/test-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [["list"]],
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://127.0.0.1:${APP_PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      command: "node e2e/support/fake-model-server.mjs",
      url: `http://127.0.0.1:${FAKE_MODEL_PORT}/health`,
      env: { FAKE_MODEL_PORT: String(FAKE_MODEL_PORT) },
      reuseExistingServer: false,
      timeout: 20_000,
    },
    {
      command: DEV_MODE
        ? `node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port ${APP_PORT}`
        : `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${APP_PORT}`,
      url: `http://127.0.0.1:${APP_PORT}`,
      // Never attach to a server that is already running: it would use another database.
      reuseExistingServer: false,
      timeout: DEV_MODE ? 180_000 : 60_000,
      // Process variables win over .env.local, so every AI setting is pinned here.
      env: {
        EVOLUTION_ENGINE_DB_PATH: path.join(runDir, "e2e.sqlite"),
        // Dev mode builds into its own folder, so it never collides with the owner's `next dev`.
        ...(DEV_MODE ? { EVOLUTION_DIST_DIR: ".next-e2e-dev" } : {}),
        EVOLUTION_AI_PROVIDER: "local",
        LOCAL_AI_BASE_URL: `http://127.0.0.1:${FAKE_MODEL_PORT}/v1`,
        LOCAL_AI_MODEL: "fake-e2e-model",
        LOCAL_AI_CONTEXT_TOKENS: String(E2E_CONTEXT_TOKENS),
        LOCAL_AI_TIMEOUT_MS: "20000",
        // Production mode: the engine's scheduler fast enough for a test (a tick a second, reactions after
        // 1.5 s); e2e/engine-timing.spec.ts checks the real timings on its own server. Dev mode keeps the
        // real timings, which dev-mode.spec.ts checks.
        ...(DEV_MODE ? {} : { EVOLUTION_ENGINE_TICK_MS: "1000", EVOLUTION_ENGINE_REACTION_DELAY_MS: "1500" }),
        LOCAL_AI_API_KEY: "",
        ANTHROPIC_API_KEY: "",
        OPENAI_API_KEY: "",
        GEMINI_API_KEY: "",
      },
    },
  ],
});
