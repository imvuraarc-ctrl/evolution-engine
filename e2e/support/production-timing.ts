// A real post on a freshly migrated database gets the engine's reaction with the PRODUCTION timings
// (a 30-second scheduler tick and a 60-second delay after posting): the owner's first post after the
// Phase 4 upgrade. Shared by the production and the dev-mode runs.
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, type Page } from "@playwright/test";

export async function realPostGetsItsReaction(page: Page, baseURL: string, dbFile: string) {
  const read = <T>(sql: string, ...params: string[]): T | undefined => {
    const db = new DatabaseSync(dbFile, { readOnly: true });
    db.exec("PRAGMA busy_timeout = 10000");
    try {
      return db.prepare(sql).get(...params) as T | undefined;
    } finally {
      db.close();
    }
  };
  await page.addInitScript(() => window.sessionStorage.setItem("evolution-engine:startup-seen", "1"));
  await page.goto(`${baseURL}/`, { timeout: 120_000 });
  expect(read<{ v: number }>("SELECT user_version AS v FROM pragma_user_version")?.v, "migrated on first use").toBeGreaterThanOrEqual(6);
  // The engine is on, unprompted: nothing waits for the first-run card's "Got it".
  await expect(page.locator("[data-first-run]")).toBeVisible();
  await expect(page.locator('[data-engine-heartbeat="running"]')).toBeVisible();
  // Quiet hours (21:00–07:00) rightly hold reactions; this check must not depend on the time of day, so it
  // turns them off the way the owner can, with the first-run card's switch (not "Got it").
  const quiet = page.locator("[data-first-run]").getByRole("switch", { name: /^Quiet hours/ });
  await quiet.click();
  await expect(quiet).toHaveAttribute("aria-checked", "false");
  await expect.poll(() => read<{ n: number }>("SELECT COUNT(*) AS n FROM engine_consent WHERE quiet_start = quiet_end")?.n).toBe(1);
  expect(read<{ seen: string | null }>("SELECT first_run_seen_at AS seen FROM engine_consent")?.seen, "'Got it' still not clicked").toBeNull();

  const composer = page.getByRole("form", { name: "Share anything" });
  await composer.getByRole("textbox").fill("I am focused on school right now and I hope everything in my life goes according to plan.");
  await composer.getByRole("button", { name: "Post", exact: true }).click();
  await expect.poll(() => read<{ id: string }>("SELECT id FROM posts ORDER BY created_at DESC LIMIT 1")?.id).toBeTruthy();
  const post = read<{ id: string; created_at: string }>("SELECT id, created_at FROM posts ORDER BY created_at DESC LIMIT 1")!;

  // Production timings: the reaction starts no sooner than a minute after the post, and within the next tick or two.
  await expect
    .poll(() => read<{ status: string }>("SELECT status FROM engine_runs WHERE post_id = ?", post.id)?.status, { timeout: 180_000, intervals: [5_000] })
    .toBe("succeeded");
  const run = read<{ started_at: string }>("SELECT started_at FROM engine_runs WHERE post_id = ?", post.id)!;
  const waited = Date.parse(run.started_at) - Date.parse(post.created_at);
  expect(waited, "no test-only fast timings").toBeGreaterThanOrEqual(60_000);
  expect(waited).toBeLessThan(150_000);

  // And the owner sees it: a card from the engine on Home, and the last look in Today.
  await page.reload();
  await expect(page.locator("[data-engine-card]").first()).toBeVisible();
  await expect(page.locator("[data-engine-heartbeat]")).toContainText(/Looked at your post: [1-9]\d* cards?\./);
  await page.screenshot({ path: path.join(process.cwd(), ".e2e-artifacts", "screens", process.env.SCREENS_LABEL || "latest", "home-first-real-post-reaction.png") });
}
