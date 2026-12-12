// The Console 2050 frame on real screens (rollout Stage 1): the start-up
// ritual with real checks, the Companion Module with real data, the Overview
// as the Home screen, and requests-this-minute on Settings. Runs after
// app.spec.ts on the same temporary workspace; makes no AI requests (the
// start-up check asks the fake model server for its model list, which is free
// and not rate limited).
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, test, type Page } from "@playwright/test";
import { APP_BACKDROPS, describeFailures, findLowContrastText } from "./support/contrast";

test.describe.configure({ mode: "serial" });

const SCREENSHOTS = path.resolve(".e2e-artifacts", "screenshots");
mkdirSync(SCREENSHOTS, { recursive: true });

const SEEN = "evolution-engine:startup-seen";
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 900, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

const skipStartup = (page: Page) => page.addInitScript((key) => window.sessionStorage.setItem(key, "1"), SEEN);

function openDb() {
  const runDir = process.env.E2E_RUN_DIR;
  if (!runDir) throw new Error("E2E_RUN_DIR is not set");
  return new DatabaseSync(path.join(runDir, "e2e.sqlite"));
}

test("start-up ritual: real checks on the first page of a session, skippable, then not again", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  const ritual = page.getByRole("dialog", { name: "Starting up" });
  await expect(ritual).toBeVisible();
  // The real checks: the database answers, the local provider is configured, the (fake) local model answers.
  await expect(ritual.getByText("Database")).toBeVisible();
  await expect(ritual.getByText("AI provider")).toBeVisible();
  await expect(ritual.locator("[data-headline]")).toHaveText("Ready");
  await page.keyboard.press("Escape");
  await expect(ritual).toHaveCount(0);
  // The local model's reachability now shows in the Companion, from that check.
  const companion = page.locator('[aria-label="Companion: what the app is doing"]');
  await expect(companion.getByText(/is ready: it answered the start-up check/)).toBeAttached({ timeout: 10_000 });

  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(ritual).toHaveCount(0);
  expect(errors, "browser errors").toEqual([]);
});

test("start-up ritual: instant with reduced motion, and a click skips it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/settings");
  const ritual = page.getByRole("dialog", { name: "Starting up" });
  await expect(ritual.locator("[data-headline]")).toHaveText("Ready");
  await expect(ritual.locator(".dna-assemble-in, .dna-assemble-ring, .dna-assemble-node")).toHaveCount(0);
  await ritual.click();
  await expect(ritual).toHaveCount(0);
});

test("start-up ritual: a failed check is said plainly and the app carries on", async ({ page }) => {
  // The fake model server is shared by the whole run, so this replays the server's own "offline" answer
  // (the service's offline branch is unit-tested in tests/console-data.test.mts).
  await page.route("**/api/console/startup", (route) =>
    route.fulfill({
      json: {
        checks: [
          { id: "database", label: "Database", ok: true, result: "OK" },
          { id: "provider", label: "AI provider", ok: true, result: "Local model" },
          {
            id: "local_model",
            label: "Local model",
            ok: false,
            result: "Offline",
            help: "The local model did not answer. Start Ollama, then open the Evolution Lab again. Everything else works.",
          },
        ],
      },
    }),
  );
  await page.goto("/");
  const ritual = page.getByRole("dialog", { name: "Starting up" });
  await expect(ritual.locator("[data-headline]")).toHaveText("Ready, with one problem");
  await expect(ritual.getByText("The local model did not answer.", { exact: false })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(ritual).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening)$/);
});

test("Companion: real values, and Working with the agent's name while a run is in progress", async ({ page }) => {
  await skipStartup(page);
  await page.goto("/agents");
  const companion = page.locator('[aria-label="Companion: what the app is doing"]');
  await expect(companion.getByText("Ready: nothing is running.")).toBeAttached();
  // app.spec.ts made real AI calls: today's tokens and the last call's context are shown.
  await expect(companion.getByText(/^Today [\d,]+ of 300,000 daily tokens are used\.$/)).toBeAttached();
  await expect(companion.getByText(/^Last AI call used [\d,]+ of 3,072 context tokens\.$/)).toBeAttached();
  await expect(page.locator("[data-companion] .text-dna-sapphire")).toHaveCount(0);

  const db = openDb();
  const runId = randomUUID();
  const agent = db.prepare("SELECT id, name FROM agents WHERE workspace_id = 'personal' AND status = 'active' LIMIT 1").get() as { id: string; name: string };
  db.prepare(
    `INSERT INTO agent_runs (id, workspace_id, agent_id, purpose, status, triggered_by, started_at)
     VALUES (?, 'personal', ?, 'task', 'running', 'local-user', ?)`,
  ).run(runId, agent.id, new Date(Date.now() - 14_000).toISOString());
  try {
    await expect(companion.getByText(new RegExp(`^Working: ${agent.name} has been running for 00:\\d\\d\\.$`))).toBeAttached({ timeout: 10_000 });
    await expect(page.getByRole("banner").getByRole("button", { name: new RegExp(`^Companion: ${agent.name} is working`) })).toBeVisible();
  } finally {
    db.prepare("DELETE FROM agent_runs WHERE id = ?").run(runId);
    db.close();
  }
  await expect(companion.getByText("Ready: nothing is running.")).toBeAttached({ timeout: 10_000 });
});

test("Companion: a compact instrument in the top bar that opens from the keyboard; a tab bar on narrow screens", async ({ page }) => {
  await skipStartup(page);
  await page.goto("/");
  const instrument = page.getByRole("banner").getByRole("button", { name: /^Companion:/ });
  await expect(instrument).toHaveAttribute("aria-expanded", "false");
  await instrument.focus();
  await page.keyboard.press("Enter");
  await expect(instrument).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator('[aria-label="Companion: what the app is doing"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(instrument).toHaveAttribute("aria-expanded", "false");
  await expect(instrument).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(instrument).toBeVisible();
  await expect(page.getByRole("banner").getByRole("navigation")).toBeHidden();
  // The familiar pattern on a phone: four tabs and More, at the bottom.
  const tabs = page.getByRole("navigation", { name: "Workspace" }).last();
  for (const label of ["Home", "Lab", "Agents", "Projects"]) await expect(tabs.getByRole("link", { name: label, exact: true })).toBeVisible();
  await expect(tabs.getByRole("link", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
  await tabs.getByRole("button", { name: /More/ }).click();
  const more = page.getByRole("dialog", { name: "More destinations" });
  for (const label of ["Objectives", "Activity", "Settings"]) await expect(more.getByRole("link", { name: label })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(more).toBeHidden();
  await tabs.getByRole("link", { name: "Agents", exact: true }).click();
  await expect(page).toHaveURL(/\/agents$/);
});

test("Home: the old Overview is kept whole under Your workspace; gold only where a human decides", async ({ page }) => {
  await skipStartup(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const main = page.locator("#main-content");
  // No approval waits, so nothing on Home is gold.
  await expect(main.locator(".dna-btn-primary")).toHaveCount(0);
  await expect(main.getByRole("heading", { level: 2, name: "Your workspace" })).toBeVisible();

  const tiles = main.getByRole("region", { name: "Go to" }).getByRole("link");
  await expect(tiles).toHaveCount(6);
  await expect(tiles.nth(0)).toContainText("Ask or plan with");
  await expect(tiles.nth(1)).toContainText(/\d+ agents? · \d+ active/);
  await expect(tiles.nth(2)).toContainText(/\d+ active · \d+ in total/);
  const nav = page.getByRole("banner").getByRole("navigation", { name: "Workspace" });
  await expect(nav.locator("[aria-current=page]")).toHaveText("Home");

  await tiles.filter({ hasText: "Objectives" }).click();
  await expect(page).toHaveURL(/\/objectives$/);
  await expect(nav.locator("[aria-current=page]")).toHaveText("Objectives");
});

test("Settings shows the requests used this minute against the limit", async ({ page }) => {
  await skipStartup(page);
  await page.goto("/settings");
  const row = page.getByText("Requests this minute").locator("..");
  await expect(row.locator("dd")).toHaveText(/^\d+ \/ 8$/);
});

for (const size of SIZES) {
  test(`console frame at ${size.width}x${size.height}: no errors, no overflow`, async ({ page }) => {
    const errors = watchErrors(page);
    await skipStartup(page);
    await page.setViewportSize(size);
    for (const [route, name] of [
      ["/", "overview"],
      ["/settings", "settings"],
      ["/agents", "agents"],
      ["/projects", "projects"],
    ] as const) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("[data-companion=ready]").first()).toBeAttached();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${route}: horizontal overflow`).toBeLessThanOrEqual(0);
      const contrast = await findLowContrastText(page, APP_BACKDROPS);
      expect(contrast.checked, `${route}: text found to check`).toBeGreaterThan(10);
      expect(contrast.failures, describeFailures(route, contrast)).toEqual([]);
      await page.screenshot({ path: path.join(SCREENSHOTS, `console-${name}-${size.width}x${size.height}.png`), fullPage: true });
    }
    expect(errors, "browser errors").toEqual([]);
  });
}
