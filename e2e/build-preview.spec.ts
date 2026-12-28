// Build mode and the recipe card (/design-preview/build, sample people): every choice by pointer, touch-sized buttons and
// keyboard, undo, one project from two routes to the shelf; readable everywhere, no requests, no errors.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { describeFailures, findLowContrastText } from "./support/contrast";
import { WIDTHS } from "./support/screens";

const SCREENSHOTS = path.resolve(".e2e-artifacts", "screenshots");
mkdirSync(SCREENSHOTS, { recursive: true });
const URL_ = "/design-preview/build";
const PREVIEW_BACKDROPS = { everywhere: ["#f8f2e6"], underTopBar: [] };
const tab = (page: Page, name: string) => page.getByRole("tab", { name });
const choose = (page: Page, group: string, name: string) => page.getByRole("group", { name: group }).getByText(name, { exact: true });
const where = (page: Page, piece: string) => page.locator(`[data-piece="${piece}"]`).getAttribute("aria-label");

for (const size of WIDTHS) {
  test(`build preview at ${size.name}: all three tabs work, are readable and send nothing`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(URL_, { waitUntil: "networkidle" });
    const requests: string[] = [];
    page.on("request", (r) => requests.push(`${r.method()} ${r.url()}`));
    const readable = async (name: string) => {
      const contrast = await findLowContrastText(page, PREVIEW_BACKDROPS);
      expect(contrast.failures, describeFailures(`build ${size.name} ${name}`, contrast)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${name}: sideways overflow`).toBeLessThanOrEqual(0);
      await page.screenshot({ path: path.join(SCREENSHOTS, `build-preview-${size.name}-${name}.png`), fullPage: true });
    };

    await choose(page, "Stone", "Ivory").click();
    await choose(page, "Roof", "Terraces").click();
    await page.getByRole("group", { name: "Extras" }).getByText("Roof garden").click();
    await expect(page.getByRole("img", { name: /^Ivory building, terraces roof/ })).toBeVisible();
    await choose(page, "Roof", "Gable").click();
    await expect(page.getByText("A roof garden needs a flat roof or terraces.")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Roof garden" })).toBeDisabled();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("checkbox", { name: "Roof garden" })).toBeChecked();
    await readable("building");

    await tab(page, "Inside your Room").click();
    for (const wall of ["Earth", "Moss", "Graphite"]) {
      await choose(page, "Walls", wall).click();
      await readable(`room-${wall.toLowerCase()}`);
    }

    await tab(page, "Make something").click();
    expect(await page.locator(".dna-btn-primary:visible").count(), "one gold action").toBe(1);
    await page.getByRole("button", { name: "Take this route: A letter people read" }).click();
    await page.getByRole("button", { name: "Add to my project: Six notebooks in one evening" }).click();
    expect(await page.locator(".dna-btn-primary:visible").count(), "one gold action").toBe(1);
    await page.getByRole("button", { name: "Change step 1" }).click();
    await page.getByRole("textbox", { name: "Step 1" }).fill("Ask my neighbours three questions");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("changed by you")).toHaveCount(1);
    await page.getByLabel("What are you making?").fill("A notebook of street letters");
    await readable("making");
    const finish = page.getByRole("button", { name: "It’s finished" });
    await expect(finish).toBeDisabled();
    for (const box of await page.getByRole("tabpanel", { name: "Make something" }).getByRole("checkbox").all()) await box.check();
    await finish.click();
    await expect(page.getByRole("heading", { name: "Finished" })).toBeFocused();
    await expect(page.locator("[data-shelf]")).toHaveText("A notebook of street letters");
    await page.getByRole("button", { name: "I made this" }).click();
    await expect(page.getByText("In the real City, it would be sent now.")).toBeVisible();
    await readable("finished");
    expect(requests, "requests while used").toEqual([]);
    expect(errors, "browser errors").toEqual([]);
  });
}

test("build preview: pieces move by dragging and by keyboard, never overlap, and can be put away and undone", async ({ page }) => {
  await page.goto(URL_, { waitUntil: "networkidle" });
  // Tabs by keyboard; what was built stays when you look elsewhere.
  await choose(page, "Stone", "Moss").click();
  await tab(page, "Your building").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab(page, "Inside your Room")).toBeFocused();
  await expect(tab(page, "Inside your Room")).toHaveAttribute("aria-selected", "true");

  await page.locator('[data-piece="plant"]').focus();
  await page.keyboard.press("ArrowDown");
  expect(await where(page, "plant")).toBe("Plant, column 4, row 6");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("Plant can’t go further that way.")).toBeVisible();

  const room = (await page.locator("[data-room]").boundingBox())!;
  const [w, h] = [room.width / 6, room.height / 6];
  const dragTo = async (piece: string, x: number, y: number) => {
    const box = (await page.locator(`[data-piece="${piece}"]`).boundingBox())!;
    await page.mouse.move(box.x + 12, box.y + 12);
    await page.mouse.down();
    await page.mouse.move(room.x + x * w + 18, room.y + y * h + 18, { steps: 8 });
    await page.mouse.up();
  };
  await dragTo("plant", 0, 2);
  expect(await where(page, "plant")).toBe("Plant, column 1, row 3");
  await dragTo("plant", 4, 1);
  await expect(page.getByText("No space for Plant there.")).toBeVisible();
  expect(await where(page, "plant")).toBe("Plant, column 1, row 3");

  await page.locator('[data-piece="story"]').click();
  await page.getByRole("button", { name: "Put it away" }).click();
  await expect(page.locator('[data-piece="story"]')).toHaveCount(0);
  await expect(page.locator("[data-phone]")).not.toContainText("Story wall");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator('[data-piece="story"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Place Lamp" }).click();
  await expect(page.locator('[data-piece="lamp"]')).toHaveCount(1);
  await expect(page.getByText("Everything is in your Room.")).toBeVisible();
  await tab(page, "Your building").click();
  await expect(page.getByRole("radio", { name: "Moss" })).toBeChecked();
});
