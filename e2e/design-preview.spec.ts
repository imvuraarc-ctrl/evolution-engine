// The hidden design preview (/design-preview): it loads without browser
// errors at three sizes, is not in the navigation, makes no server calls
// after loading, has no horizontal overflow, and honours reduced motion.
// Full-page screenshots go to .e2e-artifacts/screenshots/design-preview-*.png.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOTS = path.resolve(".e2e-artifacts", "screenshots");
mkdirSync(SCREENSHOTS, { recursive: true });

const SIZES = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1024x768", width: 1024, height: 768 },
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
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("A precision instrument for directing intelligence.");
    await page.waitForLoadState("networkidle");

    // Interacting with the motion examples stays in the browser.
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET" || !/\.(woff2|png|svg|ico)$/.test(new URL(request.url()).pathname)) requests.push(`${request.method()} ${request.url()}`);
    });
    await page.getByRole("button", { name: "Simulate a run" }).click();
    await page.getByRole("button", { name: "Open panel" }).click();
    await page.waitForTimeout(600);
    expect(requests, "requests after load").toEqual([]);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);

    await page.getByRole("button", { name: "Stop the simulation" }).click();
    await page.getByRole("button", { name: "Close panel" }).click();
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
