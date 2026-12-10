// Coordination discard and cancel, and how they interact with running work
// and recovery: tasks and runs always end in consistent states, and no task
// is left somewhere it can never leave. The AI provider is a mocked fetch
// (task replies can be held open) and the database is a temporary file.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { coordinationRetryBlock, type TaskStatus } from "@/lib/domain/agent-tasks";
import { getDb } from "@/server/db/connection";
import * as tasksRepo from "@/server/repositories/agent-tasks";
import * as coordinationsRepo from "@/server/repositories/coordinations";
import { createAgent } from "@/server/services/agents";
import { getTaskDetail, queueTask, recoverInterruptedRuns, retryTask, runTask } from "@/server/services/agent-tasks";
import {
  approveCoordination,
  cancelCoordination,
  consolidateReport,
  createCoordination,
  discardProposal,
  proposeTasks,
  runNextBatch,
} from "@/server/services/coordination";
import type { WorkspaceContext } from "@/server/workspace-context";

type Body = { response_format?: unknown };
const MINUTE = 60_000;

describe("coordination discard and cancel", () => {
  const savedEnv = { ...process.env };
  const realFetch = globalThis.fetch;
  let dir = "";
  let seq = 0;
  /** When set, task replies wait for the test to release them. */
  let hold = false;
  let gates: (() => void)[] = [];
  let taskRequests = 0;

  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), "ee-coordination-cleanup-test-"));
    for (const key of Object.keys(process.env)) {
      if (/^(EVOLUTION_|LOCAL_AI_|ANTHROPIC_|OPENAI_|GEMINI_)/.test(key)) delete process.env[key];
    }
    Object.assign(process.env, {
      EVOLUTION_ENGINE_DB_PATH: path.join(dir, "test.sqlite"),
      EVOLUTION_AI_PROVIDER: "local",
      LOCAL_AI_BASE_URL: "http://127.0.0.1:9/v1",
      LOCAL_AI_MODEL: "test-model",
      LOCAL_AI_CONTEXT_TOKENS: "8192",
      LOCAL_AI_TIMEOUT_MS: "300000",
    });
    globalThis.fetch = (async (_url: string | URL | Request, init: RequestInit = {}) => {
      const body = JSON.parse(String(init.body)) as Body;
      let content = "task deliverable";
      if (body.response_format) {
        const task = (ref: string, depends_on: string[] = []) => ({ ref, title: `Task ${ref}`, description: "Write it", role: "planner", priority: "medium", depends_on });
        content = JSON.stringify({ summary: "Three steps", tasks: [task("t1"), task("t2"), task("t3", ["t1"])] });
      } else {
        taskRequests++;
        if (hold) await new Promise<void>((resolve) => gates.push(resolve));
      }
      return new Response(
        JSON.stringify({
          model: "test-model",
          choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
          usage: { prompt_tokens: 5, completion_tokens: 5 },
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

  /** A workspace with a coordinator and a planner, and a coordination with three proposed tasks. */
  async function proposed() {
    const id = `ws-cleanup-${++seq}`;
    hold = false;
    gates = [];
    taskRequests = 0;
    const now = new Date().toISOString();
    getDb().prepare("INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, id, now, now);
    const ctx: WorkspaceContext = { workspaceId: id, actor: { type: "user", id: "local-user" } };
    for (const [name, role] of [["Coord", "coordinator"], ["Planner", "planner"]] as const) {
      assert.ok(createAgent(ctx, { name, description: "", role, instructions: "", provider: "default", model: null }).ok);
    }
    const coordinator = getDb().prepare("SELECT id FROM agents WHERE workspace_id = ? AND role = 'coordinator'").get(id)!;
    const created = createCoordination(ctx, { title: "Goal", goal: "Do three things", coordinatorAgentId: String(coordinator.id), projectId: null, objectiveId: null, maxTasks: 3 });
    assert.ok(created.ok);
    const coordinationId = created.value.id;
    const proposal = await proposeTasks(ctx, coordinationId);
    assert.ok(proposal.ok && proposal.count === 3);
    const tasks = () => tasksRepo.listTasks(getDb(), id, { coordinationId });
    const byTitle = (title: string) => tasks().find((t) => t.title === title)!;
    const coordination = () => coordinationsRepo.findCoordination(getDb(), id, coordinationId)!;
    const runsOf = (taskId: string) =>
      getDb().prepare("SELECT status, error_code FROM agent_runs WHERE task_id = ? ORDER BY started_at").all(taskId).map((r) => `${r.status}${r.error_code ? `:${r.error_code}` : ""}`);
    return { id, ctx, coordinationId, tasks, byTitle, coordination, runsOf };
  }
  const statuses = (list: { title: string; status: TaskStatus }[]) => Object.fromEntries(list.map((t) => [t.title, t.status]));
  async function untilTaskRequests(n: number) {
    for (let i = 0; i < 100 && taskRequests < n; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.equal(taskRequests, n);
  }

  /* ---- discard ---- */

  it("discardProposal: cancels every proposed task and returns the coordination to draft", async () => {
    const { ctx, coordinationId, tasks, coordination } = await proposed();
    assert.ok(discardProposal(ctx, coordinationId).ok);
    assert.equal(coordination().status, "draft");
    assert.equal(coordination().summary, null);
    assert.deepEqual(statuses(tasks()), { "Task t1": "cancelled", "Task t2": "cancelled", "Task t3": "cancelled" });
    // A new proposal can follow; the discarded tasks stay cancelled and never run.
    const again = await proposeTasks(ctx, coordinationId);
    assert.ok(again.ok);
    assert.equal(tasks().filter((t) => t.status === "pending").length, 3);
    assert.equal(tasks().filter((t) => t.status === "cancelled").length, 3);
    assert.equal(taskRequests, 0);
  });

  it("discardProposal: refused unless the plan is proposed", async () => {
    const { ctx, coordinationId, coordination } = await proposed();
    assert.ok(approveCoordination(ctx, coordinationId, true).ok);
    const refused = discardProposal(ctx, coordinationId);
    assert.match(!refused.ok ? refused.message : "", /Only a proposed plan can be discarded/);
    assert.equal(coordination().status, "active");
    assert.equal(discardProposal(ctx, "no-such-coordination").ok, false);
  });

  /* ---- cancel ---- */

  it("cancelCoordination: cancels open tasks, keeps finished ones, and stops further work", async () => {
    const { ctx, coordinationId, byTitle, coordination, runsOf } = await proposed();
    assert.ok(approveCoordination(ctx, coordinationId, true).ok);
    assert.ok((await runTask(ctx, byTitle("Task t1").id)).ok);
    assert.ok(queueTask(ctx, byTitle("Task t2").id).ok);
    assert.equal(byTitle("Task t1").status, "completed");

    assert.ok(cancelCoordination(ctx, coordinationId).ok);
    assert.equal(coordination().status, "cancelled");
    assert.equal(byTitle("Task t1").status, "completed", "finished work is kept");
    assert.deepEqual(runsOf(byTitle("Task t1").id), ["succeeded"]);
    assert.equal(byTitle("Task t2").status, "cancelled", "queued task cancelled");
    assert.equal(byTitle("Task t3").status, "cancelled", "pending task cancelled");

    const batch = await runNextBatch(ctx, coordinationId);
    assert.equal(batch.ok, false);
    assert.equal((await consolidateReport(ctx, coordinationId)).ok, false);
    assert.equal((await runTask(ctx, byTitle("Task t3").id)).ok, false);
    assert.equal(cancelCoordination(ctx, coordinationId).ok, false, "already cancelled");
    assert.equal(taskRequests, 1);
  });

  it("cancelCoordination: works from draft and proposed", async () => {
    const first = await proposed();
    assert.ok(cancelCoordination(first.ctx, first.coordinationId).ok);
    assert.equal(first.coordination().status, "cancelled");
    assert.ok(first.tasks().every((t) => t.status === "cancelled"));

    const second = await proposed();
    assert.ok(discardProposal(second.ctx, second.coordinationId).ok);
    assert.ok(cancelCoordination(second.ctx, second.coordinationId).ok, "from draft");
    assert.equal(second.coordination().status, "cancelled");
  });

  it("a task running when its coordination is cancelled finishes consistently (task completed, run succeeded)", async () => {
    const { ctx, coordinationId, byTitle, coordination, runsOf } = await proposed();
    assert.ok(approveCoordination(ctx, coordinationId, true).ok);
    hold = true;
    const pending = runTask(ctx, byTitle("Task t1").id);
    await untilTaskRequests(1);
    assert.ok(cancelCoordination(ctx, coordinationId).ok);
    assert.equal(byTitle("Task t1").status, "running", "a running task is not interrupted");
    gates.shift()!();
    const outcome = await pending;
    assert.ok(outcome.ok && outcome.status === "completed");
    assert.equal(byTitle("Task t1").status, "completed");
    assert.deepEqual(runsOf(byTitle("Task t1").id), ["succeeded"]);
    assert.equal(coordination().status, "cancelled");
  });

  it("a task running when its coordination is cancelled, then recovered, ends failed with its run; the late result is not applied", async () => {
    const { ctx, coordinationId, byTitle, runsOf } = await proposed();
    assert.ok(approveCoordination(ctx, coordinationId, true).ok);
    hold = true;
    const taskId = byTitle("Task t1").id;
    const pending = runTask(ctx, taskId);
    await untilTaskRequests(1);
    assert.ok(cancelCoordination(ctx, coordinationId).ok);
    const old = new Date(Date.now() - 8 * MINUTE).toISOString();
    getDb().prepare("UPDATE agent_tasks SET started_at = ? WHERE id = ?").run(old, taskId);
    getDb().prepare("UPDATE agent_runs SET started_at = ? WHERE task_id = ?").run(old, taskId);
    recoverInterruptedRuns(ctx);
    assert.equal(byTitle("Task t1").status, "failed");
    assert.deepEqual(runsOf(taskId), ["failed:interrupted"]);

    gates.shift()!();
    const outcome = await pending;
    assert.ok(outcome.ok && outcome.status === "failed");
    assert.equal(byTitle("Task t1").status, "failed");
    assert.equal(byTitle("Task t1").result, null);
    assert.deepEqual(runsOf(taskId), ["failed:interrupted"]);
  });

  it("a failed task in a cancelled coordination cannot be retried into a queue it can never leave", async () => {
    const { ctx, coordinationId, byTitle } = await proposed();
    assert.ok(approveCoordination(ctx, coordinationId, true).ok);
    const taskId = byTitle("Task t1").id;
    getDb().prepare("UPDATE agent_tasks SET status = 'failed', attempts = 1 WHERE id = ?").run(taskId);
    assert.ok(cancelCoordination(ctx, coordinationId).ok);
    assert.equal(byTitle("Task t1").status, "failed", "failed work is kept as a record");

    const retried = retryTask(ctx, taskId);
    assert.equal(retried.ok, false, "retry is refused");
    assert.match(!retried.ok ? retried.message : "", /coordination is cancelled/);
    assert.equal(byTitle("Task t1").status, "failed", "unchanged");
  });

  it("the task page is told not to offer Retry when the coordination is not active, with the server's own reason", async () => {
    const { ctx, coordinationId, byTitle } = await proposed();
    assert.ok(approveCoordination(ctx, coordinationId, true).ok);
    const taskId = byTitle("Task t1").id;
    getDb().prepare("UPDATE agent_tasks SET status = 'failed', attempts = 1 WHERE id = ?").run(taskId);
    assert.equal((await getTaskDetail(ctx, taskId))!.retryBlock, null, "active: Retry offered");
    assert.ok(cancelCoordination(ctx, coordinationId).ok);
    const blocked = (await getTaskDetail(ctx, taskId))!.retryBlock;
    assert.equal(blocked, "This task's coordination is cancelled, so the task can no longer run.");
    const refused = retryTask(ctx, taskId);
    assert.equal(!refused.ok && refused.message, blocked, "page and server give the same reason");
  });

  it("coordinationRetryBlock: only an active coordination (or none) allows a retry", () => {
    assert.equal(coordinationRetryBlock(null), null, "standalone task");
    assert.equal(coordinationRetryBlock(undefined), null);
    assert.equal(coordinationRetryBlock("active"), null);
    for (const status of ["draft", "proposed", "completed", "cancelled"]) {
      assert.match(coordinationRetryBlock(status) ?? "", new RegExp(`coordination is ${status}`), status);
    }
  });

  it("a failed task in an active coordination can still be retried", async () => {
    const { ctx, coordinationId, byTitle } = await proposed();
    assert.ok(approveCoordination(ctx, coordinationId, true).ok);
    const taskId = byTitle("Task t1").id;
    getDb().prepare("UPDATE agent_tasks SET status = 'failed', attempts = 1 WHERE id = ?").run(taskId);
    assert.ok(retryTask(ctx, taskId).ok);
    assert.equal(byTitle("Task t1").status, "queued");
    assert.ok((await runTask(ctx, taskId)).ok);
    assert.equal(byTitle("Task t1").status, "completed");
  });
});
