// Translucency (owner direction): three levels, the environment, and the
// sapphire glow that appears only while AI work is really in progress.
// Runs after app.spec.ts on the same temporary workspace. One AI request
// (a Lab reply the fake model holds until released).
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, test, type Page } from "@playwright/test";
import { TRANSLUCENCY_LEVELS, type TranslucencyLevel } from "../lib/design/tokens";
import { FAKE_MODEL_PORT } from "../playwright.config";
import { backdropsFor, describeFailures, findLowContrastText } from "./support/contrast";
import { FAKE_TEXT, HOLD_MARKER } from "./support/fake-model.mjs";

test.describe.configure({ mode: "serial" });

const ARTIFACTS = path.resolve(".e2e-artifacts");
const SCREENSHOTS = path.join(ARTIFACTS, "screenshots");
mkdirSync(SCREENSHOTS, { recursive: true });

const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const PAGES = [
  { route: "/", name: "overview", shot: true },
  { route: "/projects", name: "projects", shot: true },
  { route: "/settings", name: "settings", shot: false },
  { route: "/agents", name: "agents", shot: false },
] as const;

function openDb() {
  const runDir = process.env.E2E_RUN_DIR;
  if (!runDir) throw new Error("E2E_RUN_DIR is not set");
  return new DatabaseSync(path.join(runDir, "e2e.sqlite"));
}

/** Starts this browser session past the start-up ritual, at a chosen level. */
async function prepare(page: Page, level: TranslucencyLevel) {
  await page.addInitScript((level) => {
    window.sessionStorage.setItem("evolution-engine:startup-seen", "1");
    window.localStorage.setItem("evolution-engine:translucency", level);
  }, level);
}

/** A real "running" agent run in the database (what the Companion and the glow read), removed afterwards. */
function startRun(): () => void {
  const db = openDb();
  const id = randomUUID();
  db.prepare(
    `INSERT INTO agent_runs (id, workspace_id, agent_id, purpose, status, triggered_by, started_at)
     VALUES (?, 'personal', NULL, 'task', 'running', 'local-user', ?)`,
  ).run(id, new Date().toISOString());
  return () => {
    db.prepare("DELETE FROM agent_runs WHERE id = ?").run(id);
    db.close();
  };
}

const glow = (page: Page) => page.locator("[data-glow]");

for (const level of TRANSLUCENCY_LEVELS) {
  for (const working of [false, true]) {
    test(`${level}${working ? ", with the work glow" : ""}: every text stays readable at 1440 and 390`, async ({ page }) => {
      test.setTimeout(120_000);
      await prepare(page, level);
      const stop = working ? startRun() : null;
      try {
        for (const size of WIDTHS) {
          await page.setViewportSize(size);
          for (const entry of PAGES) {
            await page.goto(entry.route);
            await page.waitForLoadState("networkidle");
            await expect(page.locator("html")).toHaveAttribute("data-translucency", level);
            await expect(glow(page)).toHaveAttribute("data-glow", working ? "on" : "off", { timeout: 10_000 });
            if (working) await page.waitForTimeout(450); // the fade-in settles
            const result = await findLowContrastText(page, backdropsFor(level));
            expect(result.checked, `${entry.route}: text found`).toBeGreaterThan(10);
            expect(result.failures, describeFailures(`${level} ${entry.route} ${size.width}px`, result)).toEqual([]);
            if (entry.shot) {
              await page.screenshot({
                path: path.join(SCREENSHOTS, `translucency-${level}-${working ? "glow" : "idle"}-${entry.name}-${size.width}.png`),
                fullPage: size.width === 390,
              });
            }
          }
        }
      } finally {
        stop?.();
      }
    });
  }
}

test("the glow appears only while a Lab reply is really in progress, and leaves when it ends", async ({ page, request }) => {
  test.setTimeout(120_000);
  await prepare(page, "medium");
  await page.goto("/evolution-lab");
  await expect(page.locator("[data-companion=ready]").first()).toBeAttached();
  // Nothing is running: no glow, across more than one status refresh.
  await expect(glow(page)).toHaveAttribute("data-glow", "off");
  await page.waitForTimeout(6_000);
  await expect(glow(page)).toHaveAttribute("data-glow", "off");

  // Wait for room under the 8-requests-a-minute limit (app.spec.ts used it all).
  await expect
    .poll(
      () => {
        const db = openDb();
        const since = new Date(Date.now() - 60_000).toISOString();
        const chat = db.prepare("SELECT COUNT(*) AS n FROM authorization_log WHERE decision = 'allowed' AND action IN ('ai.reply', 'ai.plan') AND created_at >= ?").get(since) as { n: number };
        const runs = db.prepare("SELECT COUNT(*) AS n FROM agent_runs WHERE started_at >= ?").get(since) as { n: number };
        db.close();
        return Number(chat.n) + Number(runs.n);
      },
      { timeout: 70_000, intervals: [2_000] },
    )
    .toBeLessThan(8);

  await page.locator("textarea[name=content]").fill(`${HOLD_MARKER} Summarise my workspace in one line.`);
  await page.keyboard.press("Enter");
  // The model is "thinking": the glow and the Companion say work is in progress.
  await expect.poll(async () => Number(await (await request.get(`http://127.0.0.1:${FAKE_MODEL_PORT}/held`)).text()), { timeout: 15_000 }).toBe(1);
  await expect(glow(page)).toHaveAttribute("data-glow", "on", { timeout: 10_000 });
  await expect(page.getByRole("complementary").getByText(/^Working: Evolution Lab has been running for/)).toBeAttached();
  await page.screenshot({ path: path.join(SCREENSHOTS, "translucency-medium-lab-reply-in-progress-1440.png") });

  await request.get(`http://127.0.0.1:${FAKE_MODEL_PORT}/release`);
  await expect(page.getByText(FAKE_TEXT.chat).last()).toBeVisible({ timeout: 15_000 });
  await expect(glow(page)).toHaveAttribute("data-glow", "off", { timeout: 10_000 });
});

test("reduced transparency and forced colours give solid surfaces", async ({ page }) => {
  await prepare(page, "strong");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const surfaces = () =>
    page.evaluate(() => {
      const read = (selector: string) => {
        const style = getComputedStyle(document.querySelector(selector)!);
        return { background: style.backgroundColor, blur: style.backdropFilter };
      };
      return { rail: read("aside.dna-frame-rail"), bar: read("header.dna-frame-bar"), display: read("main.console-display") };
    });
  const solid = await surfaces();
  expect(solid.rail.background).toBe("rgb(230, 224, 212)");
  expect(solid.bar.background).toBe("rgb(230, 224, 212)");
  expect(solid.display.background).toBe("rgb(13, 14, 17)");
  expect(solid.rail.blur).toMatch(/blur\(0px\)/);

  await cdp.send("Emulation.setEmulatedMedia", { features: [] });
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect((await surfaces()).display.background).toBe("rgba(13, 14, 17, 0.9)"); // Strong, once allowed

  await page.emulateMedia({ forcedColors: "active" });
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(glow(page)).toBeHidden();
  expect((await surfaces()).display.background).not.toMatch(/rgba\(13, 14, 17, 0\.9\)/);
});

test("reduced motion: the glow is a still tint, with no breathing and no fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await prepare(page, "medium");
  const stop = startRun();
  try {
    await page.goto("/");
    await expect(glow(page)).toHaveAttribute("data-glow", "on", { timeout: 10_000 });
    const motion = await page.evaluate(() => {
      const outer = getComputedStyle(document.querySelector("[data-glow]")!);
      const light = getComputedStyle(document.querySelector(".dna-glow-light")!);
      return { animation: light.animationName, transition: outer.transitionDuration, opacity: outer.opacity };
    });
    expect(motion.animation).toBe("none");
    expect(motion.transition).toMatch(/^0s|^0\.0+1ms|^1e-05s/);
    expect(Number(motion.opacity)).toBeCloseTo(0.55, 2);
  } finally {
    stop();
  }
});

test("Settings: the temporary Appearance preview switch changes the level at once and this browser remembers it", async ({ page }) => {
  await page.addInitScript(() => window.sessionStorage.setItem("evolution-engine:startup-seen", "1"));
  await page.goto("/settings");
  const group = page.getByRole("group", { name: "Appearance preview (temporary): translucency" });
  await expect(group.getByRole("radio", { name: /Medium/ })).toBeChecked();
  await group.getByText("Strong").click();
  await expect(page.locator("html")).toHaveAttribute("data-translucency", "strong");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-translucency", "strong");
  await expect(page.getByRole("group", { name: "Appearance preview (temporary): translucency" }).getByRole("radio", { name: /Strong/ })).toBeChecked();
  await page.screenshot({ path: path.join(SCREENSHOTS, "translucency-settings-switch-1440.png") });
});

test("scrolling the Overview stays smooth at Strong with the glow (frame timing recorded)", async ({ page }) => {
  test.setTimeout(90_000);
  await prepare(page, "strong");
  const stop = startRun();
  const report: Record<string, unknown> = {};
  try {
    for (const size of WIDTHS) {
      await page.setViewportSize(size);
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await expect(glow(page)).toHaveAttribute("data-glow", "on", { timeout: 10_000 });
      await page.mouse.move(size.width / 2, size.height / 2);
      await page.evaluate(() => {
        const w = window as unknown as { __frames: number[] };
        w.__frames = [];
        let last = performance.now();
        const tick = (now: number) => {
          w.__frames.push(now - last);
          last = now;
          if (w.__frames.length < 600) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      for (let i = 0; i < 30; i++) {
        await page.mouse.wheel(0, i < 15 ? 120 : -120);
        await page.waitForTimeout(40);
      }
      const frames = await page.evaluate(() => (window as unknown as { __frames: number[] }).__frames.slice(1));
      const sorted = [...frames].sort((a, b) => a - b);
      const long = frames.filter((f) => f > 34).length; // more than two 60 Hz frames
      report[`${size.width}`] = {
        frames: frames.length,
        medianMs: Math.round(sorted[Math.floor(sorted.length / 2)] * 10) / 10,
        p95Ms: Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10,
        over34ms: long,
        droppedShare: Math.round((long / frames.length) * 1000) / 10,
      };
      expect(long / frames.length, `${size.width}px: share of long frames`).toBeLessThan(0.1);
    }
  } finally {
    stop();
    writeFileSync(path.join(ARTIFACTS, "scroll-frames.json"), JSON.stringify(report, null, 2));
  }
});
