// Dependency integrity: readiness fails closed, results reach downstream
// prompts (shortened only with visible markers), execution follows
// dependency order, and the coordinator's report sees every task. The AI
// provider is a mocked fetch and the database is a temporary file.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import {
  buildDependencyHandoff,
  buildReportInput,
  hasUsableResult,
  INCOMPLETE_RESULT_NOTE,
  prepareHandoffText,
  TASK_LIMITS,
  type AgentTask,
  type TaskStatus,
} from "@/lib/domain/agent-tasks";
import { getDb } from "@/server/db/connection";
import * as tasksRepo from "@/server/repositories/agent-tasks";
import * as coordinationsRepo from "@/server/repositories/coordinations";
import { createAgent } from "@/server/services/agents";
import { readiness, retryTask, runReadyTasks, runTask, cancelTask } from "@/server/services/agent-tasks";
import {
  approveCoordination,
  consolidateReport,
  createCoordination,
  proposeTasks,
  runNextBatch,
} from "@/server/services/coordination";
import type { WorkspaceContext } from "@/server/workspace-context";

/* ---------------- fixtures ---------------- */

let seq = 0;
function fixture(overrides: Partial<AgentTask> = {}): AgentTask {
  seq += 1;
  return {
    id: `task-${seq}`,
    workspaceId: "w",
    title: `Task ${seq}`,
    description: "d",
    agentId: "agent-1",
    agentName: "Planner",
    projectId: null,
    projectName: null,
    objectiveId: null,
    objectiveTitle: null,
    coordinationId: null,
    priority: "medium",
    status: "pending",
    result: null,
    errorCode: null,
    errorMessage: null,
    attempts: 0,
    createdBy: "user:local-user",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    queuedAt: null,
    startedAt: null,
    completedAt: null,
    dependsOn: [],
    ...overrides,
  };
}
const done = (result: string, extra: Partial<AgentTask> = {}) => fixture({ status: "completed", result, ...extra });

/* ---------------- pure: readiness ---------------- */

describe("readiness fails closed", () => {
  it("is ready when every dependency completed with a result", () => {
    const a = done("A result");
    const b = done("B result");
    assert.deepEqual(readiness(fixture({ dependsOn: [a.id, b.id] }), [a, b], "active"), { ready: true });
    assert.deepEqual(readiness(fixture(), []), { ready: true });
  });

  it("blocks on every dependency status other than completed", () => {
    for (const status of ["pending", "queued", "running", "failed", "cancelled"] as TaskStatus[]) {
      const dep = fixture({ status, title: "Upstream" });
      const r = readiness(fixture({ dependsOn: [dep.id] }), [dep]);
      assert.equal(r.ready, false, status);
      if (!r.ready) assert.match(r.reason, new RegExp(`“Upstream” \\(${status}\\)`), status);
    }
  });

  it("blocks when a dependency completed without a usable result", () => {
    for (const result of [null, "", "   \n "]) {
      const dep = fixture({ status: "completed", result, title: "Empty" });
      const r = readiness(fixture({ dependsOn: [dep.id] }), [dep]);
      assert.equal(r.ready, false, JSON.stringify(result));
      if (!r.ready) assert.match(r.reason, /“Empty” \(completed without a result\)/);
    }
  });

  it("blocks when a declared dependency is missing", () => {
    const present = done("ok");
    const one = readiness(fixture({ dependsOn: [present.id, "gone"] }), [present]);
    assert.equal(one.ready, false);
    if (!one.ready) assert.match(one.reason, /can no longer be found/);
    const two = readiness(fixture({ dependsOn: ["gone-1", "gone-2"] }), []);
    assert.equal(two.ready, false);
    if (!two.ready) assert.match(two.reason, /2 tasks this one depends on/);
  });

  it("keeps the existing status, agent and approval checks", () => {
    assert.equal(readiness(fixture({ status: "completed" }), []).ready, false);
    assert.equal(readiness(fixture({ agentId: null }), []).ready, false);
    assert.equal(readiness(fixture(), [], "proposed").ready, false);
    assert.equal(readiness(fixture(), [], "active").ready, true);
  });

  it("knows what a usable result is", () => {
    assert.equal(hasUsableResult({ status: "completed", result: "x" }), true);
    assert.equal(hasUsableResult({ status: "completed", result: " " }), false);
    assert.equal(hasUsableResult({ status: "failed", result: "x" }), false);
  });
});

/* ---------------- pure: handoff text ---------------- */

describe("result handoff never shortens silently", () => {
  it("passes results within the limit unchanged", () => {
    const h = prepareHandoffText("short result", 100);
    assert.deepEqual(h, { text: "short result", originalChars: 12, includedChars: 12, shortened: false });
    assert.equal(prepareHandoffText("x".repeat(100), 100).shortened, false);
  });

  it("marks shortened results with original and included character counts", () => {
    // "Z" never appears in the marker text, so counting it counts only the passed result.
    const original = "Z".repeat(14_200);
    const h = prepareHandoffText(original, 6000);
    assert.equal(h.shortened, true);
    assert.equal(h.originalChars, 14_200);
    assert.equal(h.includedChars, 6000);
    assert.ok(h.text.startsWith("Z".repeat(6000)));
    assert.match(h.text, /\[Shortened for this handoff: included the first 6,000 of 14,200 characters\. The full result is saved on the task\.\]/);
    assert.equal(h.text.split("Z").length - 1, 6000, "exactly the included characters are passed");
  });

  it("keeps an upstream incomplete-output warning that falls in the cut part", () => {
    const original = `${"b".repeat(7000)}\n\n${INCOMPLETE_RESULT_NOTE}`;
    const h = prepareHandoffText(original, 6000);
    assert.ok(h.text.endsWith(INCOMPLETE_RESULT_NOTE));
    const short = prepareHandoffText(`b\n\n${INCOMPLETE_RESULT_NOTE}`, 6000);
    assert.equal(short.text.split(INCOMPLETE_RESULT_NOTE).length - 1, 1, "not duplicated when already included");
  });

  it("lists every direct dependency in declared order and names unusable ones", () => {
    const text = buildDependencyHandoff([
      done("first result", { title: "First" }),
      done("second result", { title: "Second", agentName: null }),
      fixture({ title: "Third", status: "failed" }),
    ]);
    assert.match(text, /Results from earlier tasks you depend on \(3\):/);
    assert.ok(text.indexOf("“First”") < text.indexOf("“Second”"));
    assert.match(text, /### Result of “First” \(by Planner\)\nfirst result/);
    assert.match(text, /### Result of “Second” \(by an agent\)\nsecond result/);
    assert.match(text, /### Result of “Third” \(by Planner\)\n\[No usable result: this task is failed\.\]/);
    assert.equal(buildDependencyHandoff([]), "");
  });

  it("applies the 6,000-character limit per dependency by default", () => {
    assert.equal(TASK_LIMITS.dependencyContextChars, 6000);
    const text = buildDependencyHandoff([done("c".repeat(9000), { title: "Long" })]);
    assert.match(text, /included the first 6,000 of 9,000 characters/);
  });
});

/* ---------------- pure: report input ---------------- */

describe("coordinator report input shows every task", () => {
  it("includes all completed results, unfinished tasks with errors, and cancelled tasks", () => {
    const input = buildReportInput([
      done("alpha result", { title: "Alpha" }),
      fixture({ title: "Beta", status: "failed", errorMessage: "Model unavailable" }),
      fixture({ title: "Gamma", status: "pending" }),
      fixture({ title: "Delta", status: "cancelled" }),
    ]);
    assert.equal(input.completed.length, 1);
    assert.equal(input.unfinished.length, 2);
    assert.equal(input.cancelled.length, 1);
    assert.match(input.text, /Completed work \(1 task\):/);
    assert.match(input.text, /### Alpha \(by Planner\)\nalpha result/);
    assert.match(input.text, /- Beta \[failed\]: Model unavailable/);
    assert.match(input.text, /- Gamma \[pending\]/);
    assert.match(input.text, /Cancelled tasks \(not run\):\n- Delta/);
    assert.doesNotMatch(input.text, /All tasks that were not cancelled are complete/);
  });

  it("shares the character budget and marks each shortened result", () => {
    const input = buildReportInput([done("x".repeat(9000), { title: "One" }), done("y".repeat(100), { title: "Two" })], 10_000);
    assert.match(input.text, /included the first 5,000 of 9,000 characters/);
    assert.match(input.text, /### Two \(by Planner\)\ny{100}\n?/);
    assert.match(input.text, /All tasks that were not cancelled are complete/);
  });
});

/* ---------------- service: real execution with a fake local model ---------------- */

type Body = { messages: { role: string; content: string }[]; response_format?: unknown };
type Reply = { content: string; finish?: string; delayMs?: number };

describe("dependency execution with a fake local model", () => {
  const savedEnv = { ...process.env };
  const realFetch = globalThis.fetch;
  let dir = "";
  let requests: Body[] = [];
  let respond: (body: Body) => Reply = () => ({ content: "ok" });

  /** The user prompt of a recorded request. */
  const promptOf = (body: Body) => body.messages.find((m) => m.role === "user")?.content ?? "";
  const titleIn = (prompt: string) => /^Task: (.*)$/m.exec(prompt)?.[1] ?? "?";
  const taskPrompts = () => requests.map(promptOf).filter((p) => p.startsWith("Task: "));
  /** Default task reply: a recognisable result naming the task. */
  const resultFor = (title: string) => `RESULT-OF[${title}]: concrete deliverable text.`;

  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), "ee-dependency-test-"));
    for (const key of Object.keys(process.env)) {
      if (/^(EVOLUTION_|LOCAL_AI_|ANTHROPIC_|OPENAI_|GEMINI_)/.test(key)) delete process.env[key];
    }
    Object.assign(process.env, {
      EVOLUTION_ENGINE_DB_PATH: path.join(dir, "test.sqlite"),
      EVOLUTION_AI_PROVIDER: "local",
      LOCAL_AI_BASE_URL: "http://127.0.0.1:9/v1",
      LOCAL_AI_MODEL: "test-model",
      // The context window the real local setup uses (OLLAMA_CONTEXT_LENGTH=8192), so policy caps apply unchanged.
      LOCAL_AI_CONTEXT_TOKENS: "8192",
    });
    globalThis.fetch = (async (_url: string | URL | Request, init: RequestInit = {}) => {
      const body = JSON.parse(String(init.body)) as Body;
      requests.push(body);
      const reply = respond(body);
      if (reply.delayMs) await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
      return new Response(
        JSON.stringify({
          model: "test-model",
          choices: [{ index: 0, message: { role: "assistant", content: reply.content }, finish_reason: reply.finish ?? "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 10 },
        }),
        { status: 200 },
      );
    }) as typeof fetch;
  });

  after(() => {
    globalThis.fetch = realFetch;
    getDb().close();
    for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
    rmSync(dir, { recursive: true, force: true });
  });

  /**
   * A fresh workspace per test keeps the shared AI rate limit (8 requests
   * per minute, per workspace) out of the way without loosening it.
   */
  function workspace(name: string) {
    requests = [];
    respond = (body) => ({ content: resultFor(titleIn(promptOf(body))) });
    const now = new Date().toISOString();
    getDb().prepare("INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(name, name, now, now);
    const ctx: WorkspaceContext = { workspaceId: name, actor: { type: "user", id: "local-user" } };
    const agent = (agentName: string, role: "coordinator" | "planner" | "researcher") => {
      const created = createAgent(ctx, { name: agentName, description: "", role, instructions: "", provider: "default", model: null });
      assert.ok(created.ok);
      return created.value.id;
    };
    return { ctx, coordinatorId: agent("Coord", "coordinator"), plannerId: agent("Planner", "planner"), researcherId: agent("Researcher", "researcher") };
  }

  /** A standalone task (no coordination), optionally depending on others. */
  function addTask(ctx: WorkspaceContext, agentId: string, title: string, dependsOn: string[] = []) {
    const db = getDb();
    const now = new Date().toISOString();
    const id = tasksRepo.insertTask(
      db,
      ctx.workspaceId,
      { title, description: `Produce ${title}`, agentId, projectId: null, objectiveId: null, priority: "medium", coordinationId: null, createdBy: "user:local-user" },
      now,
    );
    for (const dep of dependsOn) tasksRepo.addDependency(db, id, dep);
    return id;
  }
  const taskById = (ctx: WorkspaceContext, id: string) => tasksRepo.findTask(getDb(), ctx.workspaceId, id)!;
  const runsOf = (taskId: string) =>
    Number(getDb().prepare("SELECT COUNT(*) AS n FROM agent_runs WHERE task_id = ?").get(taskId)?.n);

  it("runs an approved 3-task chain one task per batch and hands each result downstream", async () => {
    const { ctx, coordinatorId } = workspace("ws-chain");
    const created = createCoordination(ctx, { title: "Chain", goal: "Three steps", coordinatorAgentId: coordinatorId, projectId: null, objectiveId: null, maxTasks: 3 });
    assert.ok(created.ok);
    const id = created.value.id;
    respond = (body) =>
      body.response_format
        ? {
            content: JSON.stringify({
              summary: "s",
              tasks: [
                { ref: "a", title: "Step A", description: "Do A", role: "researcher", priority: "medium", depends_on: [] },
                { ref: "b", title: "Step B", description: "Do B", role: "planner", priority: "medium", depends_on: ["a"] },
                { ref: "c", title: "Step C", description: "Do C", role: "planner", priority: "medium", depends_on: ["b"] },
              ],
            }),
          }
        : promptOf(body).startsWith("Task: ")
          ? { content: resultFor(titleIn(promptOf(body))) }
          : { content: "FINAL REPORT" };

    assert.ok((await proposeTasks(ctx, id)).ok);
    assert.equal((await runNextBatch(ctx, id)).ok, false, "nothing runs before approval");
    assert.ok(approveCoordination(ctx, id, true).ok);

    for (const expected of ["Step A", "Step B", "Step C"]) {
      const batch = await runNextBatch(ctx, id);
      assert.ok(batch.ok);
      assert.equal(batch.completed, 1, `one task per batch (${expected})`);
      assert.equal(titleIn(taskPrompts().at(-1)!), expected, "dependency order");
    }
    const extra = await runNextBatch(ctx, id);
    assert.ok(extra.ok);
    assert.equal(extra.completed, 0);
    assert.match(extra.stoppedReason ?? "", /No tasks are ready/);

    const [a, b, c] = taskPrompts();
    assert.doesNotMatch(a, /Results from earlier tasks/);
    assert.match(b, /Results from earlier tasks you depend on \(1\):/);
    assert.ok(b.includes(`### Result of “Step A” (by Researcher)\n${resultFor("Step A")}`), "B received A's exact result");
    assert.ok(c.includes(`### Result of “Step B” (by Planner)\n${resultFor("Step B")}`), "C received B's exact result");
    assert.ok(!c.includes(resultFor("Step A")), "only direct dependencies are handed on");

    const tasks = tasksRepo.listTasks(getDb(), ctx.workspaceId, { coordinationId: id });
    for (const t of tasks) {
      assert.equal(t.status, "completed");
      assert.equal(t.result, resultFor(t.title), "saved result matches the model output");
      assert.equal(t.attempts, 1);
    }

    const report = await consolidateReport(ctx, id);
    assert.ok(report.ok);
    assert.equal(report.completed, true);
    const reportPrompt = promptOf(requests.at(-1)!);
    for (const title of ["Step A", "Step B", "Step C"]) assert.ok(reportPrompt.includes(resultFor(title)), `report sees ${title}`);
    assert.match(reportPrompt, /Completed work \(3 tasks\):/);
    assert.match(reportPrompt, /All tasks that were not cancelled are complete/);
    const saved = coordinationsRepo.findCoordination(getDb(), ctx.workspaceId, id);
    assert.equal(saved?.status, "completed");
    assert.equal(saved?.report, "FINAL REPORT");
  });

  it("hands a long, cut-off result downstream with a shortening marker and the incomplete warning", async () => {
    const { ctx, plannerId } = workspace("ws-long");
    const a = addTask(ctx, plannerId, "Long A");
    const b = addTask(ctx, plannerId, "Uses A", [a]);
    const longText = "L".repeat(7500);
    respond = (body) => (titleIn(promptOf(body)) === "Long A" ? { content: longText, finish: "length" } : { content: "B done" });

    assert.equal((await runTask(ctx, a)).ok, true);
    const stored = taskById(ctx, a).result!;
    assert.ok(stored.startsWith(longText) && stored.endsWith(INCOMPLETE_RESULT_NOTE), "full result saved with the warning");

    assert.equal((await runTask(ctx, b)).ok, true);
    const prompt = taskPrompts().at(-1)!;
    assert.ok(prompt.includes("L".repeat(6000)));
    assert.ok(!prompt.includes("L".repeat(6001)), "exactly 6,000 characters included");
    assert.match(prompt, new RegExp(`included the first 6,000 of ${stored.length.toLocaleString("en")} characters`));
    assert.ok(prompt.includes(INCOMPLETE_RESULT_NOTE), "upstream warning preserved");
  });

  it("blocks downstream work after a failure and unblocks it after a successful retry", async () => {
    const { ctx, plannerId } = workspace("ws-retry");
    const a = addTask(ctx, plannerId, "Flaky A");
    const b = addTask(ctx, plannerId, "After A", [a]);
    let failA = true;
    respond = (body) => {
      const title = titleIn(promptOf(body));
      if (title === "Flaky A" && failA) return { content: "   " }; // empty output → the run fails
      return { content: resultFor(title) };
    };

    const first = await runTask(ctx, a);
    assert.ok(first.ok && first.status === "failed");
    assert.equal(taskById(ctx, a).status, "failed");

    const blocked = await runTask(ctx, b);
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.code, "not_ready");
      assert.match(blocked.message, /“Flaky A” \(failed\)/);
    }
    const batch = await runReadyTasks(ctx, {});
    assert.equal(batch.completed + batch.failed, 0, "the batch runner skips the blocked task too");
    assert.equal(runsOf(b), 0);

    failA = false;
    assert.ok(retryTask(ctx, a).ok);
    const retried = await runTask(ctx, a);
    assert.ok(retried.ok && retried.status === "completed");
    assert.equal(taskById(ctx, a).attempts, 2);

    const unblocked = await runTask(ctx, b);
    assert.ok(unblocked.ok && unblocked.status === "completed");
    assert.ok(taskPrompts().at(-1)!.includes(resultFor("Flaky A")), "the retried result is the one handed on");
  });

  it("refuses to run a task whose dependency record is missing or has no result", async () => {
    const { ctx, plannerId } = workspace("ws-missing");
    const a = addTask(ctx, plannerId, "Present A");
    const b = addTask(ctx, plannerId, "Needs ghost", [a]);
    const c = addTask(ctx, plannerId, "Needs empty A", [a]);
    const db = getDb();

    // Simulate a dependency that can no longer be found (the schema normally prevents this).
    db.exec("PRAGMA foreign_keys = OFF");
    db.prepare("INSERT INTO agent_task_dependencies (task_id, depends_on_id) VALUES (?, 'ghost-task')").run(b);
    db.exec("PRAGMA foreign_keys = ON");
    // A dependency marked completed without any recorded result.
    db.prepare("UPDATE agent_tasks SET status = 'completed', result = '' WHERE id = ?").run(a);

    const ghost = await runTask(ctx, b);
    assert.equal(ghost.ok, false);
    if (!ghost.ok) assert.match(ghost.message, /can no longer be found/);
    const empty = await runTask(ctx, c);
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.match(empty.message, /“Present A” \(completed without a result\)/);

    const batch = await runReadyTasks(ctx, {});
    assert.equal(batch.completed + batch.failed, 0);
    assert.equal(requests.length, 0, "no AI request was made");
    assert.equal(taskById(ctx, b).status, "pending");
    assert.equal(taskById(ctx, c).status, "pending");
  });

  it("runs a task only once when two runs start at the same time", async () => {
    const { ctx, plannerId } = workspace("ws-concurrent");
    const a = addTask(ctx, plannerId, "Once");
    respond = () => ({ content: "only once", delayMs: 50 });

    const results = await Promise.all([runTask(ctx, a), runTask(ctx, a)]);
    const completed = results.filter((r) => r.ok && r.status === "completed");
    const refused = results.filter((r) => !r.ok);
    assert.equal(completed.length, 1);
    assert.equal(refused.length, 1);
    assert.equal(requests.length, 1, "one AI request");
    assert.equal(runsOf(a), 1, "one run record");
    assert.equal(taskById(ctx, a).attempts, 1);
  });

  it("gives an interim report every completed result plus unfinished and cancelled tasks", async () => {
    const { ctx, coordinatorId } = workspace("ws-report");
    const created = createCoordination(ctx, { title: "Partial", goal: "Three steps", coordinatorAgentId: coordinatorId, projectId: null, objectiveId: null, maxTasks: 3 });
    assert.ok(created.ok);
    const id = created.value.id;
    respond = (body) =>
      body.response_format
        ? {
            content: JSON.stringify({
              tasks: [
                { ref: "a", title: "First", description: "Do it", role: "planner", priority: "high", depends_on: [] },
                { ref: "b", title: "Second", description: "Do it", role: "planner", priority: "medium", depends_on: ["a"] },
                { ref: "c", title: "Third", description: "Do it", role: "researcher", priority: "low", depends_on: [] },
              ],
            }),
          }
        : promptOf(body).startsWith("Task: ")
          ? { content: resultFor(titleIn(promptOf(body))) }
          : { content: "INTERIM REPORT" };

    assert.ok((await proposeTasks(ctx, id)).ok);
    assert.ok(approveCoordination(ctx, id, true).ok);
    const third = tasksRepo.listTasks(getDb(), ctx.workspaceId, { coordinationId: id }).find((t) => t.title === "Third")!;
    assert.ok(cancelTask(ctx, third.id).ok);
    const batch = await runNextBatch(ctx, id);
    assert.ok(batch.ok);
    assert.equal(batch.completed, 1, "only First is ready; Third is cancelled");

    const report = await consolidateReport(ctx, id);
    assert.ok(report.ok);
    assert.equal(report.completed, false);
    const prompt = promptOf(requests.at(-1)!);
    assert.ok(prompt.includes(resultFor("First")));
    assert.match(prompt, /Unfinished tasks \(from task records\):\n- Second \[pending\]/);
    assert.match(prompt, /Cancelled tasks \(not run\):\n- Third/);

    const saved = coordinationsRepo.findCoordination(getDb(), ctx.workspaceId, id);
    assert.equal(saved?.status, "active", "an interim report does not complete the coordination");
    assert.match(saved?.report ?? "", /^INTERIM REPORT\n\n---\n/);
    assert.match(saved?.report ?? "", /Incomplete at the time of this report \(from task records\): “Second” \(pending\)\./);
    assert.match(saved?.report ?? "", /Cancelled, not run: “Third”\./);
  });
});
