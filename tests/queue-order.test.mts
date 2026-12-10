// Queue order: the queue runs by priority (urgent, high, medium, low), then
// oldest first, in bounded batches, and never runs a task before its
// dependencies have completed. The AI provider is a mocked fetch that records
// which task each request was for; the database is a temporary file.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { compareQueueOrder, TASK_LIMITS, type AgentTask, type TaskPriority } from "@/lib/domain/agent-tasks";
import { getDb } from "@/server/db/connection";
import * as tasksRepo from "@/server/repositories/agent-tasks";
import { createAgent } from "@/server/services/agents";
import { createTask, queueTask, runReadyTasks } from "@/server/services/agent-tasks";
import type { WorkspaceContext } from "@/server/workspace-context";

/* ---------------- pure: compareQueueOrder ---------------- */

describe("compareQueueOrder", () => {
  const task = (title: string, priority: TaskPriority, createdAt: string) => ({ title, priority, createdAt }) as AgentTask;

  it("orders by priority first: urgent, high, medium, low", () => {
    const list = [
      task("low", "low", "2026-01-01T00:00:00.000Z"),
      task("medium", "medium", "2026-01-02T00:00:00.000Z"),
      task("urgent", "urgent", "2026-01-04T00:00:00.000Z"),
      task("high", "high", "2026-01-03T00:00:00.000Z"),
    ];
    assert.deepEqual(list.sort(compareQueueOrder).map((t) => t.title), ["urgent", "high", "medium", "low"]);
  });

  it("orders tasks of the same priority oldest first", () => {
    const list = [
      task("newest", "high", "2026-03-01T00:00:00.000Z"),
      task("oldest", "high", "2026-01-01T00:00:00.000Z"),
      task("middle", "high", "2026-02-01T00:00:00.000Z"),
    ];
    assert.deepEqual(list.sort(compareQueueOrder).map((t) => t.title), ["oldest", "middle", "newest"]);
  });

  it("puts an older low-priority task after a newer high-priority one", () => {
    const list = [task("old low", "low", "2020-01-01T00:00:00.000Z"), task("new high", "high", "2026-01-01T00:00:00.000Z")];
    assert.deepEqual(list.sort(compareQueueOrder).map((t) => t.title), ["new high", "old low"]);
  });
});

/* ---------------- the queue, with a fake local model ---------------- */

describe("running the queue", () => {
  const savedEnv = { ...process.env };
  const realFetch = globalThis.fetch;
  let dir = "";
  let seq = 0;
  /** Task titles in the order their requests reached the model. */
  let order: string[] = [];

  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), "ee-queue-order-test-"));
    for (const key of Object.keys(process.env)) {
      if (/^(EVOLUTION_|LOCAL_AI_|ANTHROPIC_|OPENAI_|GEMINI_)/.test(key)) delete process.env[key];
    }
    Object.assign(process.env, {
      EVOLUTION_ENGINE_DB_PATH: path.join(dir, "test.sqlite"),
      EVOLUTION_AI_PROVIDER: "local",
      LOCAL_AI_BASE_URL: "http://127.0.0.1:9/v1",
      LOCAL_AI_MODEL: "test-model",
      LOCAL_AI_CONTEXT_TOKENS: "8192",
    });
    globalThis.fetch = (async (_url: string | URL | Request, init: RequestInit = {}) => {
      const body = JSON.parse(String(init.body)) as { messages: { role: string; content: string }[] };
      const prompt = body.messages.find((m) => m.role === "user")?.content ?? "";
      const title = /^Task: (.*)$/m.exec(prompt)?.[1] ?? "?";
      order.push(title);
      return new Response(
        JSON.stringify({
          model: "test-model",
          choices: [{ index: 0, message: { role: "assistant", content: `Result of ${title}` }, finish_reason: "stop" }],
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

  /** A fresh workspace (own rate limit) with one active agent. */
  function workspace() {
    const id = `ws-order-${++seq}`;
    order = [];
    const now = new Date().toISOString();
    getDb().prepare("INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, id, now, now);
    const ctx: WorkspaceContext = { workspaceId: id, actor: { type: "user", id: "local-user" } };
    const agent = createAgent(ctx, { name: "Worker", description: "", role: "planner", instructions: "", provider: "default", model: null });
    assert.ok(agent.ok);
    /** Creates and queues a task that looks `minutesAgo` old. */
    const add = (title: string, priority: TaskPriority, minutesAgo: number, dependsOn: string[] = []) => {
      const created = createTask(ctx, { title, description: `Produce ${title}`, agentId: agent.value.id, projectId: null, objectiveId: null, priority });
      assert.ok(created.ok);
      const taskId = created.value.id;
      getDb().prepare("UPDATE agent_tasks SET created_at = ? WHERE id = ?").run(new Date(Date.now() - minutesAgo * 60_000).toISOString(), taskId);
      for (const dependency of dependsOn) tasksRepo.addDependency(getDb(), taskId, dependency);
      assert.ok(queueTask(ctx, taskId).ok);
      return taskId;
    };
    const statusOf = (taskId: string) => tasksRepo.findTask(getDb(), id, taskId)!.status;
    return { ctx, add, statusOf };
  }

  it("runs queued tasks by priority, then oldest first, in batches of 3", async () => {
    assert.equal(TASK_LIMITS.runBatch, 3);
    const { ctx, add } = workspace();
    // Created in an order that differs from the expected run order.
    add("low, oldest", "low", 50);
    add("high, newer", "high", 10);
    add("medium", "medium", 30);
    add("urgent", "urgent", 5);
    add("high, older", "high", 20);

    const first = await runReadyTasks(ctx, { queuedOnly: true });
    assert.equal(first.completed, 3);
    assert.deepEqual(order, ["urgent", "high, older", "high, newer"]);

    const second = await runReadyTasks(ctx, { queuedOnly: true });
    assert.equal(second.completed, 2);
    assert.deepEqual(order.slice(3), ["medium", "low, oldest"]);

    const third = await runReadyTasks(ctx, { queuedOnly: true });
    assert.equal(third.completed, 0);
    assert.equal(third.stoppedReason, "No queued tasks are ready to run.");
  });

  it("never runs a task before its dependencies, even an urgent one; it runs first once they are done", async () => {
    const { ctx, add, statusOf } = workspace();
    const groundwork = add("groundwork (low)", "low", 40);
    const urgent = add("urgent, needs groundwork", "urgent", 30, [groundwork]);
    add("high", "high", 20);
    add("medium", "medium", 10);

    const first = await runReadyTasks(ctx, { queuedOnly: true });
    assert.deepEqual(order, ["high", "medium", "groundwork (low)"], "the blocked urgent task is skipped, not run early");
    assert.equal(first.completed, 3);
    assert.equal(statusOf(urgent), "queued");

    await runReadyTasks(ctx, { queuedOnly: true });
    assert.deepEqual(order.slice(3), ["urgent, needs groundwork"]);
    assert.equal(statusOf(urgent), "completed");
  });

  it("leaves a task whose dependency failed in the queue, and does not run it", async () => {
    const { ctx, add, statusOf } = workspace();
    const first = add("first", "medium", 20);
    const second = add("second (needs first)", "urgent", 10, [first]);
    getDb().prepare("UPDATE agent_tasks SET status = 'failed', attempts = 3 WHERE id = ?").run(first);

    const batch = await runReadyTasks(ctx, { queuedOnly: true });
    assert.equal(batch.completed, 0);
    assert.deepEqual(order, []);
    assert.equal(statusOf(second), "queued");
  });
});
