// Per-coordination task limit: form validation, proposal checks, the v4
// migration and the full propose → approve flow. The AI provider is a mocked
// fetch and the database is a temporary file, so nothing real is touched.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, describe, it } from "node:test";
import {
  COORDINATION_LIMITS,
  isValidTaskLimit,
  parseCoordinationProposal,
  parseTaskLimit,
  TASK_LIMIT_OPTIONS,
  validateCoordinationInput,
} from "@/lib/domain/coordination";
import { getDb } from "@/server/db/connection";
import { LATEST_SCHEMA_VERSION, migrate } from "@/server/db/migrations";
import * as tasksRepo from "@/server/repositories/agent-tasks";
import * as repo from "@/server/repositories/coordinations";
import { createAgent } from "@/server/services/agents";
import {
  approveCoordination,
  createCoordination,
  proposeTasks,
  runNextBatch,
} from "@/server/services/coordination";
import type { WorkspaceContext } from "@/server/workspace-context";

type Raw = Record<string, unknown>;

const task = (ref: string, extra: Raw = {}): Raw => ({
  ref,
  title: `Task ${ref}`,
  description: "Write it",
  role: "planner",
  priority: "medium",
  depends_on: [],
  ...extra,
});
const plan = (count: number) => JSON.stringify({ summary: "s", tasks: Array.from({ length: count }, (_, i) => task(`t${i + 1}`)) });
const form = (values: Record<string, string>) => new Map(Object.entries(values));
const validForm = { title: "Plan", goal: "Do it", coordinatorAgentId: "agent-1" };

describe("task limit: form validation", () => {
  it("offers exactly 1 to 8, defaulting to 3", () => {
    assert.deepEqual(TASK_LIMIT_OPTIONS, [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(COORDINATION_LIMITS.defaultTaskLimit, 3);
    assert.ok(isValidTaskLimit(COORDINATION_LIMITS.defaultTaskLimit));
  });

  it("accepts whole numbers from 1 to 8 sent as form text", () => {
    for (const raw of ["1", "3", "8", " 5 "]) {
      const parsed = validateCoordinationInput(form({ ...validForm, maxTasks: raw }));
      assert.ok(parsed.ok, raw);
      assert.equal(parsed.data.maxTasks, Number(raw.trim()));
    }
  });

  it("rejects anything else with a field error", () => {
    for (const raw of ["0", "9", "-1", "2.5", "abc", "", "3x", "1e1", "100"]) {
      const parsed = validateCoordinationInput(form({ ...validForm, maxTasks: raw }));
      assert.equal(parsed.ok, false, raw);
      if (!parsed.ok) assert.match(parsed.fieldErrors.maxTasks ?? "", /1 to 8/, raw);
    }
    const missing = validateCoordinationInput(form(validForm));
    assert.equal(missing.ok, false);
    assert.equal(parseTaskLimit("09"), null);
  });

  it("type-checks numbers directly", () => {
    for (const value of [0, 9, 2.5, Number.NaN, "3", null]) assert.equal(isValidTaskLimit(value), false, String(value));
  });
});

describe("task limit: proposal check", () => {
  it("accepts a proposal exactly at the limit", () => {
    const parsed = parseCoordinationProposal(plan(3), 3);
    assert.ok(parsed.ok);
    assert.equal(parsed.proposal.tasks.length, 3);
  });

  it("rejects a proposal one over the limit, naming both numbers", () => {
    const parsed = parseCoordinationProposal(plan(4), 3);
    assert.equal(parsed.ok, false);
    if (!parsed.ok) {
      assert.match(parsed.reason, /proposed 4 tasks/);
      assert.match(parsed.reason, /at most 3/);
      assert.match(parsed.reason, /Nothing was created/);
    }
  });

  it("counts incomplete tasks towards the limit", () => {
    const tasks = [task("t1"), task("t2"), { ref: "t3", title: "", description: "" }, task("t4")];
    assert.equal(parseCoordinationProposal(JSON.stringify({ tasks }), 3).ok, false);
  });

  it("keeps dependency and role cleanup unchanged within the limit", () => {
    const tasks = [
      task("t1", { depends_on: ["t2"], role: "coordinator" }),
      task("t2", { depends_on: ["t1", "t1", "missing"] }),
      task("t3", { depends_on: ["t1", "t2"], role: "researcher" }),
    ];
    const parsed = parseCoordinationProposal(JSON.stringify({ tasks }), 3);
    assert.ok(parsed.ok);
    assert.deepEqual(parsed.proposal.tasks[0].dependsOn, []);
    assert.equal(parsed.proposal.tasks[0].role, "planner");
    assert.deepEqual(parsed.proposal.tasks[1].dependsOn, ["t1"]);
    assert.deepEqual(parsed.proposal.tasks[2].dependsOn, ["t1", "t2"]);
    assert.equal(parsed.proposal.tasks[2].role, "researcher");
  });

  it("defaults to the hard ceiling of 8 and never goes above it", () => {
    assert.ok(parseCoordinationProposal(plan(8)).ok);
    assert.equal(parseCoordinationProposal(plan(9)).ok, false);
    assert.equal(parseCoordinationProposal(plan(9), 50).ok, false);
    assert.equal(parseCoordinationProposal(plan(2), 0).ok, false, "a limit below 1 is treated as 1");
  });
});

describe("migration v4: existing coordinations keep working", () => {
  it("adds max_tasks = 8 to existing rows without changing their data", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON;");
    migrate(db, 3);
    assert.equal(Number(db.prepare("PRAGMA user_version").get()?.user_version), 3);

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO agents (id, workspace_id, name, role, status, created_at, updated_at)
       VALUES ('c1', 'personal', 'Coord', 'coordinator', 'active', ?, ?)`,
    ).run(now, now);
    db.prepare(
      `INSERT INTO coordinations (id, workspace_id, title, goal, coordinator_agent_id, status, summary, created_by, created_at, updated_at)
       VALUES ('k1', 'personal', 'Old plan', 'Old goal', 'c1', 'proposed', 'Old summary', 'user:local-user', ?, ?)`,
    ).run(now, now);

    migrate(db, 4);
    assert.ok(LATEST_SCHEMA_VERSION >= 4);
    assert.equal(Number(db.prepare("PRAGMA user_version").get()?.user_version), 4);
    const old = repo.findCoordination(db, "personal", "k1");
    assert.ok(old);
    assert.equal(old.maxTasks, 8);
    assert.equal(old.title, "Old plan");
    assert.equal(old.goal, "Old goal");
    assert.equal(old.status, "proposed");
    assert.equal(old.summary, "Old summary");

    const insert = (value: unknown) =>
      db
        .prepare(
          `INSERT INTO coordinations (id, workspace_id, title, goal, status, max_tasks, created_by, created_at, updated_at)
           VALUES (?, 'personal', 't', 'g', 'draft', ?, 'user:x', ?, ?)`,
        )
        .run(crypto.randomUUID(), value as number, now, now);
    for (const bad of [0, 9, 2.5, "3x", null]) assert.throws(() => insert(bad), String(bad));
    insert(1);
    insert(8);
    db.close();
  });
});

describe("task limit: full coordination flow (mocked local model)", () => {
  const ctx: WorkspaceContext = { workspaceId: "personal", actor: { type: "user", id: "local-user" } };
  const savedEnv = { ...process.env };
  const realFetch = globalThis.fetch;
  let dir = "";
  let replies: string[] = [];
  let requests: Raw[] = [];
  let coordinatorId = "";
  let plannerId = "";
  let researcherId = "";

  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), "ee-coordination-test-"));
    for (const key of Object.keys(process.env)) {
      if (/^(EVOLUTION_|LOCAL_AI_|ANTHROPIC_|OPENAI_|GEMINI_)/.test(key)) delete process.env[key];
    }
    Object.assign(process.env, {
      EVOLUTION_ENGINE_DB_PATH: path.join(dir, "test.sqlite"),
      EVOLUTION_AI_PROVIDER: "local",
      LOCAL_AI_BASE_URL: "http://127.0.0.1:9/v1",
      LOCAL_AI_MODEL: "test-model",
    });
    globalThis.fetch = (async (_url: string | URL | Request, init: RequestInit = {}) => {
      requests.push(JSON.parse(String(init.body)) as Raw);
      const content = replies.shift() ?? "{}";
      return new Response(
        JSON.stringify({
          model: "test-model",
          choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 10 },
        }),
        { status: 200 },
      );
    }) as typeof fetch;

    const agent = (name: string, role: "coordinator" | "planner" | "researcher") => {
      const result = createAgent(ctx, { name, description: "", role, instructions: "", provider: "default", model: null });
      assert.ok(result.ok, `create ${name}`);
      return result.value.id;
    };
    coordinatorId = agent("Coord", "coordinator");
    plannerId = agent("Planner", "planner");
    researcherId = agent("Researcher", "researcher");
  });

  beforeEach(() => {
    replies = [];
    requests = [];
  });

  after(() => {
    globalThis.fetch = realFetch;
    getDb().close();
    for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
    rmSync(dir, { recursive: true, force: true });
  });

  const newCoordination = (maxTasks: number) => {
    const result = createCoordination(ctx, {
      title: `Plan ${maxTasks}`,
      goal: "Organize a learning project",
      coordinatorAgentId: coordinatorId,
      projectId: null,
      objectiveId: null,
      maxTasks,
    });
    assert.ok(result.ok);
    return result.value.id;
  };
  const tasksOf = (id: string) => tasksRepo.listTasks(getDb(), ctx.workspaceId, { coordinationId: id });
  const lastPlanRun = () =>
    getDb()
      .prepare("SELECT status, error_code, output FROM agent_runs WHERE purpose = 'coordination_plan' ORDER BY started_at DESC, rowid DESC LIMIT 1")
      .get();

  it("stores the chosen limit and refuses invalid limits on the server", () => {
    const id = newCoordination(3);
    assert.equal(repo.findCoordination(getDb(), ctx.workspaceId, id)?.maxTasks, 3);
    for (const bad of [0, 9, 2.5]) {
      const result = createCoordination(ctx, {
        title: "Bad",
        goal: "g",
        coordinatorAgentId: coordinatorId,
        projectId: null,
        objectiveId: null,
        maxTasks: bad,
      });
      assert.equal(result.ok, false, String(bad));
      if (!result.ok && result.reason === "invalid") assert.ok(result.fieldErrors.maxTasks, String(bad));
    }
  });

  it("rejects an oversized proposal: nothing created, still a draft, failure audited, approval refused", async () => {
    const id = newCoordination(3);
    replies.push(plan(5));
    const result = await proposeTasks(ctx, id);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.message, /proposed 5 tasks; this coordination allows at most 3/);

    const c = repo.findCoordination(getDb(), ctx.workspaceId, id);
    assert.equal(c?.status, "draft");
    assert.match(c?.lastError ?? "", /at most 3/);
    assert.equal(tasksOf(id).length, 0);

    const run = lastPlanRun();
    assert.equal(run?.status, "failed");
    assert.equal(run?.error_code, "invalid_output");
    assert.match(String(run?.output), /Task t5/, "the rejected output is kept for review");

    assert.equal(approveCoordination(ctx, id, true).ok, false);
    assert.equal((await runNextBatch(ctx, id)).ok, false);

    const sent = JSON.stringify(requests[0]);
    assert.match(sent, /at most 3 tasks/);
    assert.deepEqual(requests[0].response_format, { type: "json_object" });
  });

  it("accepts a proposal within the limit with assignments, dependencies and approval intact", async () => {
    const id = newCoordination(3);
    replies.push(
      JSON.stringify({
        summary: "Three steps",
        tasks: [
          task("a", { role: "researcher" }),
          task("b", { depends_on: ["a"] }),
          task("c", { depends_on: ["a", "b"] }),
        ],
      }),
    );
    const result = await proposeTasks(ctx, id);
    assert.ok(result.ok);
    assert.equal(result.count, 3);

    const c = repo.findCoordination(getDb(), ctx.workspaceId, id);
    assert.equal(c?.status, "proposed");
    const tasks = tasksOf(id);
    assert.equal(tasks.length, 3);
    const byTitle = new Map(tasks.map((t) => [t.title, t]));
    assert.equal(byTitle.get("Task a")?.agentId, researcherId);
    assert.equal(byTitle.get("Task b")?.agentId, plannerId);
    assert.ok(tasks.every((t) => t.status === "pending"));

    const deps = (taskId: string) =>
      getDb()
        .prepare("SELECT depends_on_id FROM agent_task_dependencies WHERE task_id = ?")
        .all(taskId)
        .map((r) => String(r.depends_on_id))
        .sort();
    assert.deepEqual(deps(byTitle.get("Task a")!.id), []);
    assert.deepEqual(deps(byTitle.get("Task b")!.id), [byTitle.get("Task a")!.id]);
    assert.deepEqual(deps(byTitle.get("Task c")!.id), [byTitle.get("Task a")!.id, byTitle.get("Task b")!.id].sort());

    // The coordinator (an agent) is recorded as the one who proposed the tasks.
    const proposed = getDb()
      .prepare("SELECT actor_type, actor_id, summary FROM agent_events WHERE entity_id = ? AND action = 'proposed'")
      .get(id);
    assert.equal(proposed?.actor_type, "agent");
    assert.equal(proposed?.actor_id, coordinatorId);
    assert.match(String(proposed?.summary), /proposed 3 tasks \(awaiting approval\)/);

    // Nothing runs before a person approves; approval still needs confirmation.
    assert.equal((await runNextBatch(ctx, id)).ok, false);
    assert.equal(approveCoordination(ctx, id, false).ok, false);
    assert.equal(repo.findCoordination(getDb(), ctx.workspaceId, id)?.status, "proposed");
    assert.ok(approveCoordination(ctx, id, true).ok);
    assert.equal(repo.findCoordination(getDb(), ctx.workspaceId, id)?.status, "active");
    assert.equal(requests.length, 1, "approval made no AI request");

    // Both approval decisions are in the authorization log (refused without confirmation, then allowed).
    const approvals = getDb()
      .prepare("SELECT decision FROM authorization_log WHERE action = 'coordination.approve' ORDER BY created_at, rowid")
      .all()
      .map((r) => r.decision);
    assert.deepEqual(approvals.slice(-2), ["denied", "allowed"]);
  });

  it("a coordination with the legacy limit of 8 still accepts a 5-task proposal", async () => {
    const id = newCoordination(8);
    replies.push(plan(5));
    const result = await proposeTasks(ctx, id);
    assert.ok(result.ok);
    assert.equal(tasksOf(id).length, 5);
    assert.match(JSON.stringify(requests[0]), /at most 8 tasks/);
  });
});
