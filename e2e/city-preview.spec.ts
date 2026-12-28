// The City flyover (/design-preview/city, sample people): down to a Room and back by pointer and by keyboard,
// shareable addresses, the list view, the dial, lighting a window, less motion; no requests, no errors, readable text.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { describeFailures, findLowContrastText } from "./support/contrast";
import { WIDTHS } from "./support/screens";

const SCREENSHOTS = path.resolve(".e2e-artifacts", "screenshots");
mkdirSync(SCREENSHOTS, { recursive: true });
const URL_ = "/design-preview/city";
const PREVIEW_BACKDROPS = { everywhere: ["#f8f2e6"], underTopBar: [] };
const heading = (page: Page) => page.getByRole("heading", { level: 2 }).first();
const view = (page: Page, name: "Flyover" | "List") => page.getByRole("radiogroup", { name: "How to see the City" }).getByText(name, { exact: true });
/** What is drawn right now, small enough to compare. */
const picture = (page: Page) => page.locator("[data-flyover] canvas").evaluate((c) => (c as HTMLCanvasElement).toDataURL("image/jpeg", 0.4));

for (const size of WIDTHS) {
  test(`city preview at ${size.name}: down to a Room and back, readable, sends nothing`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(URL_, { waitUntil: "networkidle" });
    // A phone starts with the list; everything else starts in the air.
    await expect(page.locator("[data-flyover]")).toHaveCount(size.width < 640 ? 0 : 1);
    const requests: string[] = [];
    // Browsers fetch the tab's icon again when the address changes; anything else would be the page's own doing.
    page.on("request", (r) => { if (new URL(r.url()).pathname !== "/favicon.ico") requests.push(`${r.method()} ${r.url()}`); });

    for (const name of ["Flyover", "List"] as const) {
      await view(page, name).click();
      for (const place of ["Publishing", "Press Lane", "The Print Room"]) {
        await page.locator("[data-place]", { hasText: place }).first().click();
        await expect(heading(page)).toHaveText(place);
        await expect(heading(page)).toBeFocused();
      }
      expect(await page.locator(".dna-btn-primary").count(), "one gold action").toBe(1);
      await page.getByRole("button", { name: "Go inside" }).click();
      await page.getByRole("button", { name: "Take this route" }).click();
      await expect(page.getByText("Nothing would run by itself.")).toBeVisible();
      await page.waitForTimeout(600);
      const contrast = await findLowContrastText(page, PREVIEW_BACKDROPS);
      expect(contrast.failures, describeFailures(`city ${size.name} ${name}`, contrast)).toEqual([]);
      await page.goBack();
      await page.goBack();
      await expect(heading(page)).toHaveText("Press Lane");
      await page.getByRole("navigation", { name: "Where you are" }).getByRole("button", { name: "City" }).click();
      await expect(heading(page)).toHaveText("The whole city");
      await page.waitForTimeout(600);
      const top = await findLowContrastText(page, PREVIEW_BACKDROPS);
      expect(top.failures, describeFailures(`city ${size.name} ${name}`, top)).toEqual([]);
      await page.screenshot({ path: path.join(SCREENSHOTS, `city-preview-${size.name}-${name.toLowerCase()}.png`), fullPage: true });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "sideways overflow").toBeLessThanOrEqual(0);
    expect(requests, "requests while used").toEqual([]);
    expect(errors, "browser errors").toEqual([]);
  });
}

test("city preview: glide by drag, arrow keys and buttons; name tags lead down; it rests when nobody moves it", async ({ page }) => {
  await page.goto(URL_, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const still = await picture(page);
  await page.waitForTimeout(400);
  expect(await picture(page), "nothing moves by itself").toBe(still);

  const box = (await page.locator("[data-flyover]").boundingBox())!;
  await page.mouse.move(box.x + 300, box.y + 250);
  await page.mouse.down();
  await page.mouse.move(box.x + 420, box.y + 300, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(900);
  const dragged = await picture(page);
  expect(dragged).not.toBe(still);
  await page.locator("[data-flyover]").focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(450);
  const keyed = await picture(page);
  expect(keyed).not.toBe(dragged);
  await page.getByRole("button", { name: "Lower" }).click();
  await page.waitForTimeout(450);
  expect(await picture(page)).not.toBe(keyed);
  await expect(heading(page)).toHaveText("The whole city");

  await page.goto(URL_, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await page.locator('[data-marker="music"]').click();
  await expect(heading(page)).toHaveText("Music");
  await page.waitForTimeout(650);
  await page.locator('[data-marker="tape-street"]').click();
  await expect(heading(page)).toHaveText("Tape Street");
});

test("city preview: an address opens its place, the dial dims, a window is lit and taken back, the view is remembered", async ({ page }) => {
  await page.goto(`${URL_}?at=food/orchard-walk/hill-farm/inside`, { waitUntil: "networkidle" });
  await expect(heading(page)).toHaveText("Hill Farm");
  await expect(page.getByText("Say honestly what failed")).toBeVisible();
  await page.goto(`${URL_}?at=atlantis`, { waitUntil: "networkidle" });
  await expect(heading(page)).toHaveText("The whole city");
  await page.getByRole("radiogroup", { name: "Tune the City" }).getByText("Exact", { exact: true }).click();
  await expect(page.locator('[data-place][data-lit="yes"]')).toHaveCount(1);
  await expect(page.locator('[data-place="publishing"]')).toHaveAttribute("data-lit", "yes");
  await page.getByLabel("District").selectOption("Music");
  await page.getByRole("button", { name: "Light it" }).click();
  await expect(page.getByText("Your window is lit in Music.")).toBeVisible();
  await expect(page.locator('[data-place="your-room"]')).toBeVisible();
  await page.getByRole("button", { name: "Take it back" }).click();
  await expect(heading(page)).toHaveText("The whole city");
  await view(page, "List").click();
  await page.reload();
  await expect(page.locator("[data-flyover]")).toHaveCount(0);
});

test("city preview: with reduced motion it arrives at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(URL_, { waitUntil: "networkidle" });
  await page.locator('[data-place="film"]').click();
  await expect(heading(page)).toHaveText("Film & Photo");
  const now = await picture(page);
  await page.waitForTimeout(300);
  expect(await picture(page)).toBe(now);
});
