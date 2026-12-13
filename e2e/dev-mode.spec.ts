// Dev-mode check (`npm run test:e2e:dev`): the app runs under `next dev`,
// which reports problems a production build hides, such as hydration
// mismatches (server and browser rendering different markup). Every key page
// must load with no console error, no console warning about hydration and no
// uncaught exception. Runs on a fresh temporary database, like the other
// e2e tests, and on its own build folder so it never disturbs a running
// `next dev`.
import { expect, test, type Page } from "@playwright/test";
import { APP_BACKDROPS, describeFailures, findLowContrastText } from "./support/contrast";
import path from "node:path";
import { realPostGetsItsReaction } from "./support/production-timing";
import { sweepScreens } from "./support/screens";

const PAGES = [
  "/",
  "/evolution-lab",
  "/agents",
  "/agents/tasks",
  "/agents/coordination",
  "/projects",
  "/objectives",
  "/activity",
  "/settings",
  "/design-preview",
] as const;

const WIDTHS = [1440, 390] as const;

/** Problems the browser reported while the page loaded and hydrated. */
function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error") problems.push(`console error: ${text}`);
    else if (message.type() === "warning" && /hydrat|did not match|server rendered/i.test(text)) problems.push(`hydration warning: ${text}`);
  });
  page.on("pageerror", (error) => problems.push(`uncaught: ${error.message}`));
  return problems;
}

// Runs first, on the run's database as the app migrated it from v5; dev mode keeps the real timings.
test("dev mode: a real post on a freshly migrated database gets its reaction with the production timings", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const runDir = process.env.E2E_RUN_DIR;
  if (!runDir) throw new Error("E2E_RUN_DIR is not set");
  await realPostGetsItsReaction(page, "", path.join(runDir, "e2e.sqlite"));
});

for (const width of WIDTHS) {
  test(`dev mode at ${width}px: key pages hydrate with no errors or warnings`, async ({ page }) => {
    // The first request compiles each page, which can take a while in dev.
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height: 900 });
    const problems = watchProblems(page);
    for (const route of PAGES) {
      await page.goto(route, { waitUntil: "networkidle", timeout: 120_000 });
      // Give React time to hydrate and report.
      await page.waitForTimeout(800);
      expect(problems, `${route} at ${width}px`).toEqual([]);
      if (route !== "/design-preview") {
        const contrast = await findLowContrastText(page, APP_BACKDROPS);
        expect(contrast.failures, describeFailures(`${route} at ${width}px`, contrast)).toEqual([]);
      }
    }
  });
}

test("dev mode: the start-up ritual finishes and closes on its own (React runs effects twice here)", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/settings", { waitUntil: "networkidle", timeout: 120_000 });
  const ritual = page.getByRole("dialog", { name: "Starting up" });
  // It shows once, reaches its results, and leaves without a click or key.
  await expect(ritual.locator("[data-headline]")).toBeVisible({ timeout: 10_000 });
  await expect(ritual).toHaveCount(0, { timeout: 15_000 });
});

test("dev mode: every text stays readable at each translucency level, with and without the work glow", async ({ page }) => {
  test.setTimeout(240_000);
  const { DatabaseSync } = await import("node:sqlite");
  const { randomUUID } = await import("node:crypto");
  const pathModule = await import("node:path");
  const { TRANSLUCENCY_LEVELS } = await import("../lib/design/tokens");
  const { backdropsFor } = await import("./support/contrast");
  const problems = watchProblems(page);
  await page.addInitScript(() => window.sessionStorage.setItem("evolution-engine:startup-seen", "1"));
  for (const level of TRANSLUCENCY_LEVELS) {
    for (const working of [false, true]) {
      const db = new DatabaseSync(pathModule.join(process.env.E2E_RUN_DIR!, "e2e.sqlite"));
      const runId = randomUUID();
      if (working) {
        db.prepare(
          `INSERT INTO agent_runs (id, workspace_id, agent_id, purpose, status, triggered_by, started_at)
           VALUES (?, 'personal', NULL, 'task', 'running', 'local-user', ?)`,
        ).run(runId, new Date().toISOString());
      }
      try {
        await page.goto("/settings", { waitUntil: "networkidle", timeout: 120_000 });
        await page.evaluate((level) => window.localStorage.setItem("evolution-engine:translucency", level), level);
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 });
          for (const route of ["/", "/projects"]) {
            await page.goto(route, { waitUntil: "networkidle", timeout: 120_000 });
            await expect(page.locator("html")).toHaveAttribute("data-translucency", level);
            await expect(page.locator("[data-glow]")).toHaveAttribute("data-glow", working ? "on" : "off", { timeout: 10_000 });
            const contrast = await findLowContrastText(page, backdropsFor(level));
            expect(contrast.failures, describeFailures(`${level}${working ? " glow" : ""} ${route} ${width}px`, contrast)).toEqual([]);
          }
        }
      } finally {
        db.prepare("DELETE FROM agent_runs WHERE id = ?").run(runId);
        db.close();
      }
    }
  }
  expect(problems).toEqual([]);
});

// Stage 2: the same readability sweep as e2e/screens.spec.ts, under `next dev`
// (dev styles load differently). The workspace here is fresh, so the sweep
// sees every screen's empty state; the detail screens are swept in production.
test("dev mode: every screen stays readable at every level, idle and glowing, at five widths", async ({ page }) => {
  test.setTimeout(45 * 60_000);
  await sweepScreens(page, { timeout: 120_000 });
});
