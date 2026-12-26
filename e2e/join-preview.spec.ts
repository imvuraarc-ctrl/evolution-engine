// The hidden browser sign-up preview (/design-preview/join, proposal in
// docs/social/phase-5-plan.md): it loads with no browser errors at five
// widths, makes no server calls while used, never overflows sideways, every
// text stays readable at every translucency level, and each screen's controls
// work. Screenshots go to .e2e-artifacts/screenshots/join-preview-*.png.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { TRANSLUCENCY_LEVELS } from "../lib/design/tokens";
import { backdropsFor, describeFailures, findLowContrastText } from "./support/contrast";
import { WIDTHS } from "./support/screens";

const SCREENSHOTS = path.resolve(".e2e-artifacts", "screenshots");
mkdirSync(SCREENSHOTS, { recursive: true });
const IDS = ["arrive", "about-you", "email", "name", "room", "sharing", "engine"];

for (const size of WIDTHS) {
  test(`join preview at ${size.name}: works, stays readable, sends nothing`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => window.sessionStorage.setItem("evolution-engine:startup-seen", "1"));
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/design-preview/join", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Joining from a browser");
    // One gold action per screen at most: gold is the person's decision.
    for (const id of IDS) expect(await page.locator(`section#${id} .dna-btn-primary`).count(), id).toBeLessThanOrEqual(1);
    await page.screenshot({ path: path.join(SCREENSHOTS, `join-preview-${size.name}.png`), fullPage: true });

    const requests: string[] = [];
    page.on("request", (r) => requests.push(`${r.method()} ${r.url()}`));

    const about = page.locator("section#about-you");
    const answer = async (year: string, state: string) => {
      await about.getByLabel("Month").fill("1");
      await about.getByLabel("Day").fill("15");
      await about.getByLabel("Year").fill(year);
      await about.getByLabel("Where do you live?").selectOption(state);
      await about.getByRole("button", { name: "Continue" }).click();
    };
    await about.getByRole("button", { name: "Continue" }).click();
    await expect(about.getByRole("status")).toContainText("enter a full date of birth");
    await answer(String(new Date().getFullYear() - 12), "Maryland");
    await expect(about.getByRole("status")).toContainText("can’t open an account");
    await answer("1990", "Outside the United States");
    await expect(about.getByRole("status")).toContainText("can’t open an account");
    await answer("1990", "Maryland");
    await expect(about.getByRole("status")).toContainText("Next, your email");

    const name = page.locator("section#name");
    await name.getByLabel("Handle").fill("maya");
    await expect(name.getByRole("status")).toContainText("taken");
    await expect(name.getByRole("button", { name: "Open my Room" })).toBeDisabled();
    await name.getByLabel("Handle").fill("new_name");
    await expect(name.getByText("@new_name", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Add a passkey" }).click();
    const room = page.locator("section#room");
    await room.getByLabel("Write a post").fill("x".repeat(300));
    await room.getByRole("button", { name: "Publish to my Room" }).click();
    await expect(room.getByRole("listitem")).toHaveCount(2);
    await room.getByRole("button", { name: "Report" }).click();
    await expect(room.getByRole("status")).toContainText("Reported and hidden");

    const sharing = page.locator("section#sharing");
    await sharing.getByRole("button", { name: "Stop sharing: Your story" }).click();
    await expect(sharing.getByRole("listitem")).toHaveCount(2);
    await sharing.getByRole("button", { name: "Delete my account" }).click();
    await expect(sharing.getByText("This can’t be undone.")).toBeVisible();
    await page.getByRole("button", { name: "Show it linked" }).click();
    await expect(page.locator("section#engine").getByRole("button", { name: "Unlink" })).toBeVisible();
    expect(requests, "requests while used").toEqual([]);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
    for (const level of TRANSLUCENCY_LEVELS) {
      await page.evaluate((l) => document.documentElement.setAttribute("data-translucency", l), level);
      const contrast = await findLowContrastText(page, backdropsFor(level));
      expect(contrast.checked, "text found").toBeGreaterThan(50);
      expect(contrast.failures, describeFailures(`join preview ${size.name} · ${level}`, contrast)).toEqual([]);
    }
    expect(errors, "browser errors").toEqual([]);
  });
}
