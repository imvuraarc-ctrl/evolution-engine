// Run finishing and recovery: a run and its task never disagree. A slow run
// still within its provider's timeout is not recovered; a run older than the
// cutoff is recovered (run and task together), and a late result after that
// is not applied. The AI provider is a mocked fetch held open by a gate, rows
// are backdated instead of really waiting, and the database is a temporary file.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { getDb } from "@/server/db/connection";
import * as tasksRepo from "@/server/repositories/agent-tasks";
import { createAgent } from "@/server/services/agents";
import {
  recoverInterruptedRuns,
  retryTask,
  runTask,
  STALE_RUN_MARGIN_MS,
  staleRunCutoffMs,
} from "@/server/services/agent-tasks";
import type { WorkspaceContext } from "@/server/workspace-context";

const MINUTE = 60_000;

/* ---------------- the cutoff follows the configured timeout ---------------- */

describe("interrupted-run cutoff", () => {
  const saved = process.env.LOCAL_AI_TIMEOUT_MS;
  after(() => {
    if (saved === undefined) delete process.env.LOCAL_AI_TIMEOUT_MS;
    else process.env.LOCAL_AI_TIMEOUT_MS = saved;
  });
  const cutoffWith = (value: string | undefined) => {
    if (value === undefined) delete process.env.LOCAL_AI_TIMEOUT_MS;
    else process.env.LOCAL_AI_TIMEOUT_MS = value;
    return staleRunCutoffMs();
  };

  it("is the shared 90-second timeout plus a 2-minute margin by default", () => {
    assert.equal(STALE_RUN_MARGIN_MS, 2 * MINUTE);
    assert.equal(cutoffWith(undefined), 90_000 + 2 * MINUTE);
  });

  it("follows a longer LOCAL_AI_TIMEOUT_MS", () => {
    assert.equal(cutoffWith("300000"), 7 * MINUTE);
    assert.equal(cutoffWith("600000"), 12 * MINUTE);
  });

  it("never drops below the cloud timeout, and ignores an invalid setting", () => {
    assert.equal(cutoffWith("30000"), 90_000 + 2 * MINUTE);
    assert.equal(cutoffWith("abc"), 90_000 + 2 * MINUTE);
    assert.equal(cutoffWith("9999999"), 90_000 + 2 * MINUTE);
  });
});

/* ---------------- recovery and late results with a fake local model ---------------- */

type Body = { messages: { role: string; content: string }[] };

describe("run finishing with a fake local model", () => {
  const savedEnv = { ...process.env };
  const realFetch = globalThis.fetch;
  let dir = "";
  let requests: Body[] = [];
  /** Pending provider answers, released by the test in order. */
  let gates: (() => void)[] = [];

  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), "ee-run-finishing-test-"));
    for (const key of Object.keys(process.env)) {
      if (/^(EVOLUTION_|LOCAL_AI_|ANTHROPIC_|OPENAI_|GEMINI_)/.test(key)) delete process.env[key];
    }
    Object.assign(process.env, {
      EVOLUTION_ENGINE_DB_PATH: path.join(dir, "test.sqlite"),
      EVOLUTION_AI_PROVIDER: "local",
      LOCAL_AI_BASE_URL: "http://127.0.0.1:9/v1",
      LOCAL_AI_MODEL: "test-model",
      LOCAL_AI_CONTEXT_TOKENS: "8192",
      // The real local setup's timeout: cutoff = 5 min + 2 min = 7 min.
      LOCAL_AI_TIMEOUT_MS: "300000",
    });
    globalThis.fetch = (async (_url: string | URL | Request, init: RequestInit = {}) => {
      requests.push(JSON.parse(String(init.body)) as Body);
      await new Promise<void>((resolve) => gates.push(resolve));
      return new Response(
        JSON.stringify({
          model: "test-model",
          choices: [{ index: 0, message: { role: "assistant", content: "LATE-OR-NOT deliverable" }, finish_reason: "stop" }],
          usage: { prompt_tokens: 11, completion_tokens: 7 },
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

  /** A fresh workspace (and agent) per test keeps the shared rate limit out of the way. */
  function workspace(name: string) {
    requests = [];
    gates = [];
    const now = new Date().toISOString();
    getDb().prepare("INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(name, name, now, now);
    const ctx: WorkspaceContext = { workspaceId: name, actor: { type: "user", id: "local-user" } };
    const created = createAgent(ctx, { name: "Planner", description: "", role: "planner", instructions: "", provider: "default", model: null });
    assert.ok(created.ok);
    const taskId = tasksRepo.insertTask(
      getDb(),
      name,
      { title: "Slow work", description: "Produce it", agentId: created.value.id, projectId: null, objectiveId: null, priority: "medium", coordinationId: null, createdBy: "user:local-user" },
      now,
    );
    return { ctx, taskId };
  }

  const task = (ctx: WorkspaceContext, id: string) => tasksRepo.findTask(getDb(), ctx.workspaceId, id)!;
  const runs = (taskId: string) =>
    getDb()
      .prepare("SELECT id, status, error_code, error_message, output, input_tokens, output_tokens FROM agent_runs WHERE task_id = ? ORDER BY started_at")
      .all(taskId) as { id: string; status: string; error_code: string | null; error_message: string | null; output: string | null; input_tokens: number | null; output_tokens: number | null }[];
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
  /** Pretends the task and/or its runs started `ms` ago. */
  function backdate(taskId: string, ms: { task?: number; run?: number }) {
    if (ms.task !== undefined) getDb().prepare("UPDATE agent_tasks SET started_at = ? WHERE id = ?").run(ago(ms.task), taskId);
    if (ms.run !== undefined) getDb().prepare("UPDATE agent_runs SET started_at = ? WHERE task_id = ? AND status = 'running'").run(ago(ms.run), taskId);
  }
  async function untilRequests(n: number) {
    for (let i = 0; i < 100 && requests.length < n; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.equal(requests.length, n, `${n} AI request(s) in flight`);
  }
  const release = () => gates.shift()!();

  it("does not recover a slow run that is still within the provider's timeout; it completes normally", async () => {
    const { ctx, taskId } = workspace("ws-slow");
    const pending = runTask(ctx, taskId);
    await untilRequests(1);
    // Older than the old fixed 5-minute cutoff, younger than the new 7-minute one.
    backdate(taskId, { task: 6 * MINUTE, run: 6 * MINUTE });
    recoverInterruptedRuns(ctx);
    assert.equal(task(ctx, taskId).status, "running");
    assert.equal(runs(taskId)[0].status, "running");

    release();
    const outcome = await pending;
    assert.deepEqual(outcome.ok && outcome.status, "completed");
    assert.equal(task(ctx, taskId).status, "completed");
    assert.equal(task(ctx, taskId).result, "LATE-OR-NOT deliverable");
    assert.equal(runs(taskId)[0].status, "succeeded");
  });

  it("recovers a run older than the cutoff, and a late result does not overwrite it: run and task both failed", async () => {
    const { ctx, taskId } = workspace("ws-late");
    const pending = runTask(ctx, taskId);
    await untilRequests(1);
    backdate(taskId, { task: 8 * MINUTE, run: 8 * MINUTE });
    recoverInterruptedRuns(ctx);
    assert.equal(task(ctx, taskId).status, "failed");
    assert.equal(task(ctx, taskId).errorCode, "interrupted");
    assert.equal(runs(taskId)[0].status, "failed");
    assert.equal(runs(taskId)[0].error_code, "interrupted");

    release();
    const outcome = await pending;
    assert.ok(outcome.ok);
    assert.equal(outcome.status, "failed", "never reported as completed");
    assert.match(outcome.message, /not applied/);

    const [run] = runs(taskId);
    assert.equal(run.status, "failed");
    assert.equal(run.error_code, "interrupted");
    assert.equal(run.output, null, "the late text is not stored as the run's output");
    assert.ok(run.error_message?.includes(tasksRepo.LATE_RESULT_NOTE), "the late arrival is noted on the run");
    assert.equal(run.input_tokens, 11, "tokens the late answer used still count");
    assert.equal(run.output_tokens, 7);
    const after = task(ctx, taskId);
    assert.equal(after.status, "failed");
    assert.equal(after.result, null);
    assert.equal(after.errorCode, "interrupted");
  });

  it("a late result after recovery and a retry leaves the retry untouched", async () => {
    const { ctx, taskId } = workspace("ws-retry");
    const first = runTask(ctx, taskId);
    await untilRequests(1);
    backdate(taskId, { task: 8 * MINUTE, run: 8 * MINUTE });
    recoverInterruptedRuns(ctx);
    assert.ok(retryTask(ctx, taskId).ok, "a recovered task can be retried");

    const second = runTask(ctx, taskId);
    await untilRequests(2);
    assert.equal(task(ctx, taskId).status, "running");
    assert.equal(task(ctx, taskId).attempts, 2);

    release(); // the first, late answer
    const firstOutcome = await first;
    assert.ok(firstOutcome.ok && firstOutcome.status === "failed");
    assert.equal(task(ctx, taskId).status, "running", "the old run does not fail the retry");
    assert.equal(runs(taskId)[1].status, "running");

    release(); // the retry's answer
    const secondOutcome = await second;
    assert.ok(secondOutcome.ok && secondOutcome.status === "completed");
    assert.equal(task(ctx, taskId).status, "completed");
    assert.deepEqual(runs(taskId).map((r) => r.status), ["failed", "succeeded"]);
  });

  it("recovers a task only together with its run", async () => {
    const { ctx, taskId } = workspace("ws-together");
    const pending = runTask(ctx, taskId);
    await untilRequests(1);
    // The task looks stale but its run does not: neither is recovered.
    backdate(taskId, { task: 8 * MINUTE });
    recoverInterruptedRuns(ctx);
    assert.equal(task(ctx, taskId).status, "running");
    assert.equal(runs(taskId)[0].status, "running");
    release();
    const outcome = await pending;
    assert.ok(outcome.ok && outcome.status === "completed");
  });

  it("never reports success when the task left `running` during the run, and fails the run to match", async () => {
    const { ctx, taskId } = workspace("ws-changed");
    const pending = runTask(ctx, taskId);
    await untilRequests(1);
    getDb().prepare("UPDATE agent_tasks SET status = 'cancelled' WHERE id = ?").run(taskId);
    release();
    const outcome = await pending;
    assert.ok(outcome.ok);
    assert.equal(outcome.status, "failed");
    assert.match(outcome.message, /not applied/);
    assert.equal(task(ctx, taskId).status, "cancelled");
    assert.equal(runs(taskId)[0].status, "failed");
    assert.equal(runs(taskId)[0].error_code, "not_applied");
  });

  it("still runs a task only once when two runs start at the same time", async () => {
    const { ctx, taskId } = workspace("ws-twice");
    const both = Promise.all([runTask(ctx, taskId), runTask(ctx, taskId)]);
    await untilRequests(1);
    release();
    const results = await both;
    assert.equal(results.filter((r) => r.ok && r.status === "completed").length, 1);
    // Refused either by the readiness check (already running) or by the atomic claim.
    assert.equal(results.filter((r) => !r.ok && (r.code === "not_ready" || r.code === "conflict")).length, 1);
    assert.equal(requests.length, 1, "one AI request");
    assert.equal(runs(taskId).length, 1, "one run record");
    assert.equal(task(ctx, taskId).attempts, 1);
  });
});
