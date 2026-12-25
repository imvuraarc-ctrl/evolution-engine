// Every screen of the app, for the Stage 2 sweep: each one is loaded at five
// widths and at every translucency level, with and without the work glow, and
// every rendered text must stay readable (contrast.ts). Optional screenshots
// (Strong, at 1440 and 390, idle and glowing) record each screen's look.
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, type Page } from "@playwright/test";
import { TRANSLUCENCY_LEVELS } from "../../lib/design/tokens";
import { backdropsFor, describeFailures, findLowContrastText } from "./contrast";

export const WIDTHS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1024", width: 1024, height: 768 },
  { name: "900", width: 900, height: 900 },
  { name: "768", width: 768, height: 1024 },
  { name: "390", width: 390, height: 844 },
] as const;

export type Screen = { name: string; route: string };

function openDb() {
  const runDir = process.env.E2E_RUN_DIR;
  if (!runDir) throw new Error("E2E_RUN_DIR is not set");
  return new DatabaseSync(path.join(runDir, "e2e.sqlite"));
}

/** Every route, with real ids from the e2e workspace for the detail pages. */
export function allScreens(): Screen[] {
  const db = openDb();
  const first = (sql: string) => (db.prepare(sql).get() as { id: string } | undefined)?.id;
  const ids = {
    agent: first("SELECT id FROM agents ORDER BY created_at LIMIT 1"),
    task: first("SELECT id FROM agent_tasks ORDER BY created_at LIMIT 1"),
    coordination: first("SELECT id FROM coordinations ORDER BY created_at LIMIT 1"),
    project: first("SELECT id FROM projects ORDER BY created_at LIMIT 1"),
    objective: first("SELECT id FROM objectives ORDER BY created_at LIMIT 1"),
    conversation: first("SELECT id FROM conversations ORDER BY created_at LIMIT 1"),
  };
  db.close();
  const screens: (Screen | null)[] = [
    { name: "home", route: "/" },
    { name: "lab", route: "/evolution-lab" },
    ids.conversation ? { name: "lab-conversation", route: `/evolution-lab/${ids.conversation}` } : null,
    { name: "agents", route: "/agents" },
    { name: "agents-new", route: "/agents/new" },
    ids.agent ? { name: "agent", route: `/agents/${ids.agent}` } : null,
    ids.agent ? { name: "agent-edit", route: `/agents/${ids.agent}/edit` } : null,
    { name: "tasks", route: "/agents/tasks" },
    { name: "tasks-new", route: "/agents/tasks/new" },
    ids.task ? { name: "task", route: `/agents/tasks/${ids.task}` } : null,
    { name: "coordination", route: "/agents/coordination" },
    { name: "coordination-new", route: "/agents/coordination/new" },
    ids.coordination ? { name: "coordination-detail", route: `/agents/coordination/${ids.coordination}` } : null,
    { name: "projects", route: "/projects" },
    { name: "projects-new", route: "/projects/new" },
    ids.project ? { name: "project", route: `/projects/${ids.project}` } : null,
    ids.project ? { name: "project-edit", route: `/projects/${ids.project}/edit` } : null,
    { name: "objectives", route: "/objectives" },
    { name: "objectives-new", route: "/objectives/new" },
    ids.objective ? { name: "objective-edit", route: `/objectives/${ids.objective}/edit` } : null,
    { name: "activity", route: "/activity" },
    { name: "settings", route: "/settings" },
  ];
  return screens.filter((s): s is Screen => s !== null);
}

/**
 * A real "running" agent run (what the Companion and the glow read). Returns the cleanup. Its start time is
 * kept recent, so a slow sweep never outlives the app's stale-run cutoff (which rightly marks a run that
 * runs too long as interrupted).
 */
export function startRun(): () => void {
  const db = openDb();
  const id = randomUUID();
  db.prepare(
    `INSERT INTO agent_runs (id, workspace_id, agent_id, purpose, status, triggered_by, started_at)
     VALUES (?, 'personal', NULL, 'task', 'running', 'local-user', ?)`,
  ).run(id, new Date().toISOString());
  const fresh = setInterval(() => {
    try {
      db.prepare("UPDATE agent_runs SET started_at = ? WHERE id = ? AND status = 'running'").run(new Date().toISOString(), id);
    } catch {
      // The app was writing at that moment ("database is locked"); the next tick tries again.
    }
  }, 20_000);
  return () => {
    clearInterval(fresh);
    db.prepare("DELETE FROM agent_runs WHERE id = ?").run(id);
    db.close();
  };
}

/**
 * Loads every screen at every level and width, idle and with the glow; every
 * text must stay readable and nothing may overflow sideways. Screenshots go
 * to `.e2e-artifacts/screens/<label>/` when a label is given.
 */
export async function sweepScreens(page: Page, options: { label?: string; screens?: Screen[]; timeout?: number } = {}) {
  const screens = options.screens ?? allScreens();
  const shots = options.label ? path.resolve(".e2e-artifacts", "screens", options.label) : null;
  if (shots) mkdirSync(shots, { recursive: true });
  await page.addInitScript(() => window.sessionStorage.setItem("evolution-engine:startup-seen", "1"));
  const failures: string[] = [];
  for (const level of TRANSLUCENCY_LEVELS) {
    await page.goto("/settings", { waitUntil: "networkidle", timeout: options.timeout });
    await page.evaluate((level) => window.localStorage.setItem("evolution-engine:translucency", level), level);
    for (const working of [false, true]) {
      const stop = working ? startRun() : null;
      try {
        for (const size of WIDTHS) {
          await page.setViewportSize({ width: size.width, height: size.height });
          for (const screen of screens) {
            await page.goto(screen.route, { waitUntil: "networkidle", timeout: options.timeout });
            await expect(page.locator("html")).toHaveAttribute("data-translucency", level);
            await expect(page.locator("[data-glow]")).toHaveAttribute("data-glow", working ? "on" : "off", { timeout: 10_000 });
            if (working) await page.waitForTimeout(420); // the fade-in settles
            const where = `${screen.route} · ${level}${working ? " · glow" : ""} · ${size.name}px`;
            const contrast = await findLowContrastText(page, backdropsFor(level));
            if (contrast.checked < 5) failures.push(`${where}: only ${contrast.checked} texts found`);
            if (contrast.failures.length) failures.push(describeFailures(where, contrast));
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            if (overflow > 0) failures.push(`${where}: ${overflow}px horizontal overflow`);
            if (shots && level === "strong" && (size.name === "1440" || size.name === "390")) {
              await page.screenshot({ path: path.join(shots, `${screen.name}-${size.name}-${working ? "glow" : "idle"}.png`), fullPage: true });
            }
          }
        }
      } finally {
        stop?.();
      }
    }
  }
  expect(failures, failures.join("\n\n")).toEqual([]);
}
