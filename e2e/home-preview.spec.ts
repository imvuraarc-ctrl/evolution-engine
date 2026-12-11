// The hidden Home & engine's-voice preview (/design-preview/home, proposal in
// docs/social/feed.md):
// - it loads with no browser errors at five widths;
// - it makes no server calls while used and has no horizontal overflow;
// - every text stays readable at every translucency level;
// - it is not linked from the app.
// The frame swaps its top navigation for a bottom tab bar below 900px. The
// engine's three tiers show: an action with Undo, a rule's run, and an
// approval request with the feed's only gold button. The
// Companion instrument and the More sheet work from the keyboard. A
// suggestion's "Not helpful" asks why, and the care card offers 988.
// Screenshots go to .e2e-artifacts/screenshots/home-preview-*.png.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { TRANSLUCENCY_LEVELS } from "../lib/design/tokens";
import { backdropsFor, describeFailures, findLowContrastText } from "./support/contrast";

const SCREENSHOTS = path.resolve(".e2e-artifacts", "screenshots");
mkdirSync(SCREENSHOTS, { recursive: true });

const SIZES = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "900x900", width: 900, height: 900 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844 },
] as const;

for (const size of SIZES) {
  test(`home preview at ${size.name}: loads with no errors, no overflow, no server calls`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => window.sessionStorage.setItem("evolution-engine:startup-seen", "1"));
    await page.setViewportSize({ width: size.width, height: size.height });

    await page.goto("/design-preview/home");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good morning");
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Concept preview · sample data, not your real posts")).toBeVisible();

    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET" || !/\.(woff2|png|svg|ico)$/.test(new URL(request.url()).pathname)) requests.push(`${request.method()} ${request.url()}`);
    });

    // Navigation: a labelled row on top from 900px, a bottom tab bar + More below it; Home is current.
    // Both bars are in the markup; role queries see only the one that is shown at this width.
    const shown = page.getByRole("navigation", { name: "Workspace" });
    await expect(shown).toHaveCount(1);
    const wide = size.width >= 900;
    await expect(shown.getByRole("button", { name: "More" })).toHaveCount(wide ? 0 : 1);
    await expect(shown.locator('[aria-current="page"]')).toContainText("Home");
    if (wide) {
      for (const label of ["Home", "Evolution Lab", "Agents", "Projects", "Objectives", "Activity", "Settings"]) {
        await expect(shown.getByRole("link", { name: label, exact: true })).toBeVisible();
      }
    } else {
      await shown.getByRole("button", { name: "More" }).click();
      const sheet = page.getByRole("dialog", { name: "More destinations" });
      await expect(sheet.getByRole("link", { name: "Settings" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
    }

    // The Companion instrument opens and closes from the keyboard; focus returns to it.
    const companion = page.getByRole("button", { name: /Companion: ready/ });
    await companion.focus();
    await page.keyboard.press("Enter");
    await expect(companion).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("region", { name: "Companion: what the app is doing" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(companion).toHaveAttribute("aria-expanded", "false");
    await expect(companion).toBeFocused();

    // The engine's cards: why, how sure, and three actions; "Not helpful" asks what was off.
    const card = page.locator('[data-engine-card="suggestion"]').first();
    await expect(card.getByText("Why: drawn from")).toBeVisible();
    await expect(card.getByText("Sure", { exact: true })).toBeVisible();
    await card.getByRole("button", { name: "Not helpful" }).click();
    await card.getByRole("button", { name: "Bad timing" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Bad timing" })).toBeVisible();
    await page.getByRole("status").filter({ hasText: "Bad timing" }).getByRole("button", { name: "Undo" }).click();

    // Tier 1: an action the engine took on its own, with its reason and Undo.
    const action = page.locator('[data-engine-card="action"]').first();
    await expect(action).toContainText("I created 3 tasks");
    await action.getByRole("button", { name: "Undo" }).click();
    await expect(action.getByRole("status")).toContainText("Undone");
    await action.getByRole("button", { name: "Redo" }).click();
    // Tier 2: a run by one of the owner's rules names the rule.
    await expect(page.locator('[data-engine-card="action"]').filter({ hasText: "Rule:" })).toHaveCount(1);
    // Tier 3: a protected action waits for the one gold "Approve" in the feed.
    const approval = page.locator('[data-engine-card="approval"]');
    await expect(approval).toContainText("Leaves this machine");
    await expect(page.locator("section#feed .dna-btn-primary")).toHaveCount(1);
    await approval.getByRole("button", { name: "Decline" }).click();
    await expect(approval.getByRole("status")).toContainText("Nothing left this machine");
    await approval.getByRole("button", { name: "Back" }).click();

    // Trust screens are all there; the care card offers 988 and 741741.
    for (const id of ["first-run", "knows", "care"]) await expect(page.locator(`section#${id}`)).toBeVisible();
    await expect(page.locator("section#care")).toContainText("988");
    await expect(page.locator("section#care")).toContainText("741741");
    await page.waitForTimeout(300);
    expect(requests, "requests after load").toEqual([]);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);

    for (const level of TRANSLUCENCY_LEVELS) {
      await page.evaluate((level) => document.documentElement.setAttribute("data-translucency", level), level);
      const contrast = await findLowContrastText(page, backdropsFor(level));
      expect(contrast.checked, "text found").toBeGreaterThan(50);
      expect(contrast.failures, describeFailures(`home preview ${size.name} · ${level}`, contrast)).toEqual([]);
    }

    await page.evaluate(() => document.documentElement.setAttribute("data-translucency", "strong"));
    await page.screenshot({ path: path.join(SCREENSHOTS, `home-preview-${size.name}.png`), fullPage: true });
    expect(errors, "browser errors").toEqual([]);
  });
}

test("home preview is not linked from the app", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('a[href^="/design-preview"]')).toHaveCount(0);
});
