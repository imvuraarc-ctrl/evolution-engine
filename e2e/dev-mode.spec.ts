// Dev-mode check (`npm run test:e2e:dev`): the app runs under `next dev`,
// which reports problems a production build hides, such as hydration
// mismatches (server and browser rendering different markup). Every key page
// must load with no console error, no console warning about hydration and no
// uncaught exception. Runs on a fresh temporary database, like the other
// e2e tests, and on its own build folder so it never disturbs a running
// `next dev`.
import { expect, test, type Page } from "@playwright/test";
import { APP_BACKDROPS, describeFailures, findLowContrastText } from "./support/contrast";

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
