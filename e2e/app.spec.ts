// End-to-end smoke tests: the key flows a person takes, in order, on a fresh
// workspace. Run with `npm run test:e2e`. The app runs on 127.0.0.1:3123 with
// its own temporary database; AI replies come from the fake model server
// (e2e/support/fake-model.mjs), so no Ollama or paid API is involved.
//
// Note: the app allows 8 AI requests per minute; this file makes exactly 8
// (chat, refused message, plan, one task, coordination plan, two coordination
// tasks, report). Add AI calls only with that limit in mind.
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, test, type Page } from "@playwright/test";
import { FAKE_TEXT } from "./support/fake-model.mjs";
import { E2E_CONTEXT_TOKENS } from "../playwright.config";

test.describe.configure({ mode: "serial" });

// The start-up ritual shows once per browser session (tested in console.spec.ts);
// these flows begin past it, as a person's second page would.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.sessionStorage.setItem("evolution-engine:startup-seen", "1"));
});

const SCREENSHOTS = path.resolve(".e2e-artifacts", "screenshots");
mkdirSync(SCREENSHOTS, { recursive: true });

const PROJECT = "Community newsletter";
const OBJECTIVE = "Find the first 50 subscribers";

/** Saves a full-page screenshot for the usability pass. */
async function shot(page: Page, name: string) {
  // Wait until streamed content has replaced the loading skeletons.
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".animate-pulse")).toHaveCount(0);
  await page.screenshot({ path: path.join(SCREENSHOTS, `${name}.png`), fullPage: true });
}

/**
 * Success and error notices: at most one at a time, drawn in the top bar so
 * it never covers the page's content.
 */
async function expectOneNoticeOutsideContent(page: Page) {
  const notices = page.locator("[data-notice]");
  await expect(notices).toHaveCount(1);
  // Measured from the top of the page: after a navigation Next.js may keep a small scroll offset.
  await page.evaluate(() => window.scrollTo(0, 0));
  const notice = await notices.boundingBox();
  const main = await page.locator("#main-content").boundingBox();
  expect(notice && main, "notice and main are on screen").toBeTruthy();
  expect(notice!.y + notice!.height, "notice ends above the content").toBeLessThanOrEqual(main!.y + 1);
}

/** The Lab message box (its placeholder changes with the mode). */
const composer = (page: Page) => page.locator("textarea[name=content]");

/** Errors the browser reported on this page (console errors and uncaught exceptions). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/** This run's temporary database; used only to set up the one state the UI cannot reach quickly. */
function openDb() {
  const runDir = process.env.E2E_RUN_DIR;
  if (!runDir) throw new Error("E2E_RUN_DIR is not set");
  return new DatabaseSync(path.join(runDir, "e2e.sqlite"));
}

const PAGES = [
  { path: "/", heading: /^Good (morning|afternoon|evening)$/, name: "home" },
  { path: "/evolution-lab", heading: null, name: "lab" },
  { path: "/agents", heading: "Agent Headquarters", name: "agents", empty: "No agents yet" },
  { path: "/agents/tasks", heading: "Tasks", name: "tasks", empty: "No tasks yet" },
  { path: "/agents/coordination", heading: "Coordination", name: "coordination", empty: "No coordinations yet" },
  { path: "/projects", heading: "Projects", name: "projects", empty: "No projects yet" },
  { path: "/objectives", heading: "Objectives", name: "objectives", empty: "No objectives yet" },
  { path: "/activity", heading: "Activity", name: "activity", empty: "No activity yet" },
  { path: "/settings", heading: "Settings", name: "settings" },
] as const;

test("every main page loads without browser errors and shows its empty state", async ({ page }) => {
  const errors = watchErrors(page);
  for (const entry of PAGES) {
    await page.goto(entry.path);
    if (entry.heading) await expect(page.getByRole("heading", { level: 1 }).first()).toHaveText(entry.heading);
    if ("empty" in entry) await expect(page.getByText(entry.empty, { exact: true })).toBeVisible();
    await shot(page, `empty-${entry.name}`);
  }

  // The top navigation reaches every section, Home first, under the public name.
  await page.goto("/");
  await expect(page).toHaveTitle(/Evo Engine$/);
  await expect(page.getByRole("banner").getByRole("link", { name: "Evo Engine — Home" })).toBeVisible();
  const nav = page.getByRole("banner").getByRole("navigation", { name: "Workspace" });
  for (const label of ["Home", "Evo Lab", "Agents", "Projects", "Objectives", "Activity", "Settings"]) {
    await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  await expect(nav.getByRole("link").first()).toHaveText("Home");
  await nav.getByRole("link", { name: "Projects" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  // The Lab keeps its address; only its name changed.
  await nav.getByRole("link", { name: "Evo Lab", exact: true }).click();
  await expect(page).toHaveURL(/\/evolution-lab$/);
  await expect(page).toHaveTitle("Evo Lab · Evo Engine");

  expect(errors, "browser errors").toEqual([]);
});

test("create a project and an objective", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/projects/new");
  await shot(page, "form-new-project");
  await page.getByLabel("Name").fill(PROJECT);
  await page.getByLabel("Description").fill("A monthly local newsletter.");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(PROJECT);

  await page.goto("/objectives/new");
  await shot(page, "form-new-objective");
  await page.getByLabel("Title").fill(OBJECTIVE);
  await page.getByLabel("Project").selectOption({ label: PROJECT });
  await page.getByRole("button", { name: "Create objective" }).click();
  // A new objective opens its project, where it is listed.
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
  await expect(page.getByText(OBJECTIVE).first()).toBeVisible();
  await shot(page, "filled-project-detail");

  await page.goto("/projects");
  await expect(page.getByText(PROJECT).first()).toBeVisible();
  await shot(page, "filled-projects");
  await page.goto("/objectives");
  await expect(page.getByText(OBJECTIVE).first()).toBeVisible();
  await shot(page, "filled-objectives");
  expect(errors, "browser errors").toEqual([]);
});

test("Lab chat: send a message, get a reply, open Context details", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/evolution-lab");
  await composer(page).fill("In one sentence, what is a context window?");
  await page.keyboard.press("Enter");
  await expect(page.getByText(FAKE_TEXT.chat)).toBeVisible();
  await expect(page).toHaveURL(/\/evolution-lab\/[0-9a-f-]{36}$/);

  await page.getByText("Context details").last().click();
  await expect(page.getByText(`of ${E2E_CONTEXT_TOKENS.toLocaleString("en")} tokens`).last()).toBeVisible();
  await shot(page, "lab-chat-reply");
  expect(errors, "browser errors").toEqual([]);
});

test("Lab: a message too long for the model is refused in plain language", async ({ page }) => {
  await page.goto("/evolution-lab");
  await composer(page).fill(`Please summarise this. ${"word ".repeat(1_560)}`);
  await page.keyboard.press("Enter");
  // Shown both on the message ("No reply. …") and as a notice above the message box.
  const refusal = /Your message is too long for the current model\..*Shorten it or split it into smaller messages\./;
  await expect(page.getByRole("paragraph").filter({ hasText: refusal })).toBeVisible();
  await expect(page.getByText(/^No reply\. Your message is too long/)).toBeVisible();
  await shot(page, "lab-message-too-long");
});

test("Lab plan: propose a plan and apply it after confirming", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/evolution-lab");
  await page.getByText("Plan", { exact: true }).click();
  await expect(page.getByRole("radio", { name: "Plan" })).toBeChecked();
  await composer(page).fill("Plan the newsletter launch.");
  await page.keyboard.press("Enter");

  await expect(page.getByText(FAKE_TEXT.planObjective).first()).toBeVisible();
  // The composer keeps the mode the person chose after the reply arrives.
  await expect(page).toHaveURL(/\/evolution-lab\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("radio", { name: "Plan" })).toBeChecked();
  await shot(page, "lab-plan-proposal");
  await page.getByRole("button", { name: /Review & add 1/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await shot(page, "lab-plan-confirm");
  await dialog.getByRole("button", { name: "Add objectives" }).click();
  await expect(dialog).toBeHidden();

  await page.goto("/objectives");
  await expect(page.getByText(FAKE_TEXT.planObjective).first()).toBeVisible();
  expect(errors, "browser errors").toEqual([]);
});

test("agents: install the starter team, create a task, run it to completion", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/agents");
  await page.getByRole("button", { name: "Create starter team" }).click();
  await expect(page.getByText(/^7 agents · each has its own role/)).toBeVisible();
  await expect(page.getByText(/^Created 7 agents: Coordinator/)).toBeVisible();
  await shot(page, "filled-agents");

  await page.goto("/agents/tasks/new");
  await shot(page, "form-new-task");
  await page.getByLabel("Title").fill("Draft a welcome email");
  await page.getByLabel("What should the agent produce?").fill("A short welcome email for new subscribers.");
  await page.getByLabel("Assigned agent").selectOption({ label: "Planner · Planner" });
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page).toHaveURL(/\/agents\/tasks\/[0-9a-f-]{36}$/);

  await page.getByRole("button", { name: "Run now" }).click();
  await expect(page.getByRole("region", { name: "Result" })).toContainText("Fake result for Draft a welcome email.");
  await expect(page.getByRole("main").getByText("Completed", { exact: true }).first()).toBeVisible();
  await shot(page, "task-completed");

  await page.goto("/agents/tasks");
  await shot(page, "filled-tasks");
  expect(errors, "browser errors").toEqual([]);
});

test("coordination: propose, approve, run, final report", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/agents/coordination/new");
  await shot(page, "form-new-coordination");
  await page.getByLabel("Title").fill("Newsletter launch");
  await page.getByLabel("Shared goal").fill("Prepare the first issue of the community newsletter.");
  await page.getByRole("button", { name: "Create coordination" }).click();
  await expect(page).toHaveURL(/\/agents\/coordination\/[0-9a-f-]{36}$/);

  await page.getByRole("button", { name: "Propose tasks" }).click();
  // The closed approval dialog also lists the titles, so only visible matches count.
  for (const title of FAKE_TEXT.coordinationTasks) await expect(page.getByText(title).filter({ visible: true }).first()).toBeVisible();
  await shot(page, "coordination-proposed");

  await page.getByRole("button", { name: /Review & approve/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Approve plan" }).click();
  await expect(dialog).toBeHidden();

  // The second task depends on the first, so it runs in the next batch.
  await expect(page.getByText("0/2 completed · 1 ready now", { exact: false })).toBeVisible();
  await shot(page, "coordination-approved");
  const runBatch = page.getByRole("button", { name: "Run next batch" });
  await runBatch.click();
  await expect(page.getByText("1/2 completed · 1 ready now", { exact: false })).toBeVisible();
  // The one gold (primary) action is the next step: running, while a task is ready…
  const consolidate = page.getByRole("button", { name: "Consolidate report" });
  await expect(runBatch).toHaveClass(/\bbg-action\b/);
  await expect(consolidate).not.toHaveClass(/\bbg-action\b/);
  await expectOneNoticeOutsideContent(page);
  await runBatch.click();
  await expect(page.getByText("2/2 completed · 0 ready now", { exact: false })).toBeVisible();
  // Several actions in a row still leave one notice, and it goes away by itself.
  await expectOneNoticeOutsideContent(page);
  await expect(page.locator("[data-notice]")).toHaveCount(0, { timeout: 8_000 });
  // …and the report once nothing is left to run.
  await expect(consolidate).toHaveClass(/\bbg-action\b/);
  await expect(runBatch).not.toHaveClass(/\bbg-action\b/);
  await consolidate.click();

  await expect(page.getByRole("region", { name: "Final report" })).toContainText(FAKE_TEXT.report);
  await expect(page.getByText(/This coordination is completed/)).toBeVisible();
  await shot(page, "coordination-final-report");

  await page.goto("/agents/coordination");
  await shot(page, "filled-coordination");
  await page.goto("/activity");
  await shot(page, "filled-activity");
  await page.goto("/");
  await shot(page, "filled-overview");
  expect(errors, "browser errors").toEqual([]);
});

test("Retry is hidden for a failed task in a cancelled coordination", async ({ page }) => {
  const errors = watchErrors(page);
  // A coordination made and cancelled through the UI.
  await page.goto("/agents/coordination/new");
  await page.getByLabel("Title").fill("Cancelled plan");
  await page.getByLabel("Shared goal").fill("A coordination that is cancelled.");
  await page.getByRole("button", { name: "Create coordination" }).click();
  await expect(page).toHaveURL(/\/agents\/coordination\/[0-9a-f-]{36}$/);
  const coordinationId = page.url().split("/").pop()!;

  // A failed task in it, plus a failed task outside any coordination as a control.
  // Failing a run for real would need more AI requests than the per-minute limit allows here.
  const db = openDb();
  const workspaceId = (db.prepare("SELECT workspace_id FROM coordinations WHERE id = ?").get(coordinationId) as { workspace_id: string }).workspace_id;
  const now = new Date().toISOString();
  const insert = db.prepare(
    `INSERT INTO agent_tasks (id, workspace_id, title, description, coordination_id, priority, status,
       error_code, error_message, attempts, created_by, created_at, updated_at)
     VALUES (?, ?, ?, 'Seeded for the Retry check.', ?, 'medium', 'failed', 'provider_error', 'The AI provider failed.', 1, 'local-user', ?, ?)`,
  );
  const inCoordination = randomUUID();
  const standalone = randomUUID();
  insert.run(inCoordination, workspaceId, "Failed task in cancelled coordination", coordinationId, now, now);
  insert.run(standalone, workspaceId, "Failed standalone task", null, now, now);
  db.close();

  await page.reload();
  await page.getByRole("button", { name: "Cancel coordination" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Cancel coordination" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/This coordination is cancelled/)).toBeVisible();

  // Control: an ordinary failed task offers Retry.
  await page.goto(`/agents/tasks/${standalone}`);
  await expect(page.getByRole("button", { name: /Retry \(1\/3\)/ })).toBeVisible();

  await page.goto(`/agents/tasks/${inCoordination}`);
  await expect(page.getByText(/Cannot be retried: This task's coordination is cancelled/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Retry/ })).toHaveCount(0);
  await shot(page, "task-retry-hidden-cancelled-coordination");
  expect(errors, "browser errors").toEqual([]);
});
