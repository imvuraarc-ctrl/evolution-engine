import { defineConfig, devices } from "@playwright/test";

/** Browser tests for the City. Run them with `npm run test:e2e` (city/e2e/run.mjs), which makes a fresh database. */
if (!process.env.CITY_E2E) throw new Error("Start the City's browser tests with `npm run test:e2e`.");

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./.e2e-artifacts/test-results",
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [["list"]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: { baseURL: process.env.CITY_PUBLIC_URL, trace: "retain-on-failure", ...(process.env.CITY_E2E_CHROME ? { launchOptions: { executablePath: process.env.CITY_E2E_CHROME } } : {}) },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 860 } } }],
  webServer: { command: "node ../node_modules/next/dist/bin/next start --hostname localhost --port 3223", url: "http://localhost:3223", reuseExistingServer: false, timeout: 60_000 },
});
