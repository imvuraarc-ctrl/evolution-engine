// The hidden design preview (/design-preview): it loads without browser
// errors at three sizes, is not in the navigation, makes no server calls
// after loading, has no horizontal overflow, and honours reduced motion. The
// Companion Module works with the keyboard and the start-up demo can be
// skipped, is instant with reduced motion and states a failed check plainly.
// Full-page screenshots go to .e2e-artifacts/screenshots/design-preview-*.png.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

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
  test(`design preview at ${size.name}: no errors, no overflow, no server calls`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: size.width, height: size.height });

    await page.goto("/design-preview");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("A home console for directing intelligence.");
    await page.waitForLoadState("networkidle");

    // Interacting with the motion examples stays in the browser.
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET" || !/\.(woff2|png|svg|ico)$/.test(new URL(request.url()).pathname)) requests.push(`${request.method()} ${request.url()}`);
    });
    await page.getByRole("button", { name: "Simulate a run" }).click();
    await page.getByRole("button", { name: "Open panel" }).click();
    await page.getByRole("button", { name: "Play start-up" }).click();
    await page.locator("#companion").getByRole("button", { expanded: true }).first().click();
    await page.waitForTimeout(1500);
    expect(requests, "requests after load").toEqual([]);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);

    // Home tiles: every label on one line, and the chevron never touches it.
    const tiles = await page.locator("section[aria-labelledby='home-band'] li").evaluateAll((items) =>
      items.map((item) => {
        // The text itself, not its box (the box fills the column).
        const range = document.createRange();
        range.selectNodeContents(item.querySelector("span.text-dna-md")!);
        const label = range.getBoundingClientRect();
        const chevron = item.querySelector("svg[data-chevron]")!.getBoundingClientRect();
        return { text: item.querySelector("span.text-dna-md")!.textContent, labelHeight: label.height, gap: chevron.left - label.right };
      }),
    );
    expect(tiles.length, "home tiles").toBe(6);
    for (const tile of tiles) {
      expect(tile.labelHeight, `${tile.text}: label on one line`).toBeLessThanOrEqual(30);
      expect(tile.gap, `${tile.text}: space between label and chevron`).toBeGreaterThanOrEqual(8);
    }

    await page.getByRole("button", { name: "Stop the simulation" }).click();
    await page.getByRole("button", { name: "Close panel" }).click();
    await page.locator("#companion").getByRole("button", { expanded: false }).first().click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SCREENSHOTS, `design-preview-${size.name}.png`), fullPage: true });
    // One image per section as well, for review at readable size.
    await page.locator("header").first().screenshot({ path: path.join(SCREENSHOTS, `design-preview-${size.name}-00-header.png`) });
    const ids = await page.locator("section[id]").evaluateAll((els) => els.map((el) => el.id));
    for (const [index, id] of ids.entries()) {
      await page.locator(`section#${id}`).screenshot({ path: path.join(SCREENSHOTS, `design-preview-${size.name}-${String(index + 1).padStart(2, "0")}-${id}.png`) });
    }
    expect(errors, "browser errors").toEqual([]);
  });
}

test("design preview is not in the navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation").first().getByRole("link")).toHaveCount(7);
  await expect(page.locator('a[href="/design-preview"]')).toHaveCount(0);
});

test("design preview: live motion runs only while simulated, and stops with reduced motion", async ({ page }) => {
  await page.goto("/design-preview#motion");
  const animated = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll("#motion .dna-live-orbit, #motion .dna-live-pulse")].filter(
          (el) => getComputedStyle(el).animationName !== "none",
        ).length,
    );
  expect(await animated(), "nothing moves while idle").toBe(0);
  await page.getByRole("button", { name: "Simulate a run" }).click();
  expect(await animated(), "live work animates").toBeGreaterThan(0);

  // The preview's switch, then the real system setting.
  await page.getByLabel("Simulate reduced motion").check();
  expect(await animated(), "simulated reduced motion").toBe(0);
  await page.getByLabel("Simulate reduced motion").uncheck();
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animated(), "system reduced motion").toBe(0);
  await expect(page.getByText("Running", { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOTS, "design-preview-reduced-motion.png"), fullPage: false });
});

test("design preview: the Companion Module opens and closes from the keyboard and leaves out missing values", async ({ page }) => {
  await page.goto("/design-preview#companion");
  const modules = page.locator("#companion section[aria-label^='Companion']");
  await expect(modules).toHaveCount(3);
  const toggle = modules.first().getByRole("button");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(modules.first().getByText("Last AI call used 2,310 of 8,192 context tokens.")).toBeAttached();
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(modules.first().getByText("Last AI call used", { exact: false })).toBeHidden();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");

  // A fresh workspace with a cloud model: no context row, no reachability claim.
  const fresh = modules.nth(2);
  await expect(fresh.getByText("Last AI call", { exact: false })).toHaveCount(0);
  await expect(fresh.getByText(/is ready|is offline/)).toHaveCount(0);
  await expect(fresh.getByText("Sample data, not from your workspace")).toBeVisible();
  await expect(modules.nth(1).getByText("Working: Researcher has been running for 00:14.")).toBeAttached();
});

test("design preview: the start-up demo can be skipped, is instant with reduced motion, and says when a check fails", async ({ page }) => {
  await page.goto("/design-preview#startup");
  const stage = page.getByRole("group", { name: "Start-up ritual demo (sample results)" });
  const animating = () => stage.locator(".dna-assemble-in, .dna-assemble-ring, .dna-assemble-node");
  await expect(stage.getByText("Sample results: this preview runs no checks")).toBeVisible();

  await page.getByRole("button", { name: "Play start-up" }).click();
  await expect(stage.getByText("Click or press any key to skip")).toBeVisible();
  await expect(animating().first()).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(animating()).toHaveCount(0);
  await expect(stage.locator("[data-headline]")).toHaveText("Ready");

  await page.getByLabel("Show a failed check").check();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Play again" }).click();
  await expect(animating()).toHaveCount(0);
  await expect(stage.getByText("Offline", { exact: false })).toBeVisible();
  await expect(stage.getByText(/The local model did not answer\. Start Ollama/)).toBeVisible();
  await expect(stage.locator("[data-headline]")).toHaveText("Ready, with one problem");
  await stage.screenshot({ path: path.join(SCREENSHOTS, "design-preview-startup-failed-check.png") });
});
