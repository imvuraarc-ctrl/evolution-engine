// The hidden social concept preview (/design-preview/social): it loads with
// no browser errors at five widths, makes no server calls while used, has no
// horizontal page overflow (the skyline scrolls inside its own frame), keeps
// every text readable, and is not linked from the app. The Frequency dial
// and the two-sided Encounter opt-in work with real controls.
// Screenshots go to .e2e-artifacts/screenshots/social-preview-*.png.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { describeFailures, findLowContrastText } from "./support/contrast";

const SCREENSHOTS = path.resolve(".e2e-artifacts", "screenshots");
mkdirSync(SCREENSHOTS, { recursive: true });

const SIZES = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "900x900", width: 900, height: 900 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844 },
] as const;

/** The preview's own champagne ground: nothing shows through it. */
const PREVIEW_BACKDROPS = { everywhere: ["#f8f2e6"], underTopBar: [] };

for (const size of SIZES) {
  test(`social preview at ${size.name}: loads with no errors, no overflow, no server calls`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: size.width, height: size.height });

    await page.goto("/design-preview/social");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Not an office with a machine. A city.");
    await page.waitForLoadState("networkidle");

    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET" || !/\.(woff2|png|svg|ico)$/.test(new URL(request.url()).pathname)) requests.push(`${request.method()} ${request.url()}`);
    });

    // Every section is there, and every one says its data is a sample.
    for (const id of ["city", "list", "room", "caravan", "encounter"]) await expect(page.locator(`section#${id}`)).toBeVisible();
    await expect(page.getByText(/Sample (data|city), not real people/)).toHaveCount(5);

    // The Frequency dial: Off lights every district; Exact lights only the closest match.
    const districts = page.locator("[data-district]");
    await expect(districts).toHaveCount(6);
    await expect(page.locator('[data-district][data-lit="yes"]')).toHaveCount(6);
    await page.getByRole("radiogroup", { name: "Tune the City" }).getByText("Exact", { exact: true }).click();
    await expect(page.locator('[data-district][data-lit="yes"]')).toHaveCount(1);
    await expect(page.locator('[data-district="publishing"]')).toHaveAttribute("data-lit", "yes");
    // Gold windows are human posts and blue windows are live engines, in the sample counts.
    await expect(page.locator('[data-window="gold"]')).toHaveCount(101);
    await expect(page.locator('[data-window="sapphire"]')).toHaveCount(6);

    // Encounter: nothing about the other person shows until both say yes.
    const encounter = page.locator("section#encounter");
    await expect(encounter.getByText("Tomás · The Print Room")).toHaveCount(0);
    await encounter.getByRole("button", { name: "Yes, introduce us" }).click();
    await expect(encounter.getByRole("status")).toContainText("Waiting for them");
    await expect(encounter.getByText("Tomás · The Print Room")).toHaveCount(0);
    await encounter.getByRole("button", { name: "Simulate their yes (sample)" }).click();
    await expect(encounter.getByRole("status")).toContainText("Introduced");
    await expect(encounter.getByText("Tomás · The Print Room")).toBeVisible();
    await encounter.getByRole("button", { name: "Start the sample again" }).click();
    await page.getByRole("radiogroup", { name: "Tune the City" }).getByText("Off", { exact: true }).click();
    await page.waitForTimeout(500);
    expect(requests, "requests after load").toEqual([]);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);

    const contrast = await findLowContrastText(page, PREVIEW_BACKDROPS);
    expect(contrast.checked, "text found").toBeGreaterThan(50);
    expect(contrast.failures, describeFailures(`social preview ${size.name}`, contrast)).toEqual([]);

    await page.screenshot({ path: path.join(SCREENSHOTS, `social-preview-${size.name}.png`), fullPage: true });
    const ids = await page.locator("section[id]").evaluateAll((els) => els.map((el) => el.id));
    for (const [index, id] of ids.entries()) {
      await page.locator(`section#${id}`).screenshot({ path: path.join(SCREENSHOTS, `social-preview-${size.name}-${String(index + 1).padStart(2, "0")}-${id}.png`) });
    }
    expect(errors, "browser errors").toEqual([]);
  });
}

test("social preview is not linked from the app", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('a[href^="/design-preview"]')).toHaveCount(0);
});
