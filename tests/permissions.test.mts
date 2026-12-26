// Permission rules: every permission level allows and refuses what it
// should, for people, agents and the system; external actions stay off; the
// per-minute rate limit and the daily token budget hold at their exact
// boundaries (late-result tokens included); protected actions need an
// explicit confirmation; and the authorization log records the right actor.
// The database is a temporary file; no AI request is made.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { ACTIONS, type ActionId } from "@/lib/domain/permissions";
import { getDb } from "@/server/db/connection";
import * as tasksRepo from "@/server/repositories/agent-tasks";
import * as conversationsRepo from "@/server/repositories/conversations";
import { authorize, getPolicyLimits, getUsageToday } from "@/server/security/permissions";
import { createAgent, installStarterTeam } from "@/server/services/agents";
import { createTask } from "@/server/services/agent-tasks";
import { approveCoordination } from "@/server/services/coordination";
import { applyPlan } from "@/server/services/intelligence";
import type { Actor, WorkspaceContext } from "@/server/workspace-context";

const savedEnv = { ...process.env };
let dir = "";
let wsSeq = 0;

before(() => {
  dir = mkdtempSync(path.join(tmpdir(), "ee-permissions-test-"));
  for (const key of Object.keys(process.env)) {
    if (/^(EVOLUTION_|LOCAL_AI_|ANTHROPIC_|OPENAI_|GEMINI_)/.test(key)) delete process.env[key];
  }
  process.env.EVOLUTION_ENGINE_DB_PATH = path.join(dir, "test.sqlite");
});

after(() => {
  getDb().close();
  for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
  Object.assign(process.env, savedEnv);
  rmSync(dir, { recursive: true, force: true });
});

/** A fresh workspace per test, so rate-limit and budget counts never leak between tests. */
function workspace() {
  const id = `ws-perm-${++wsSeq}`;
  const now = new Date().toISOString();
  getDb().prepare("INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, id, now, now);
  const as = (actor: Actor): WorkspaceContext => ({ workspaceId: id, actor });
  return {
    id,
    user: as({ type: "user", id: "local-user" }),
    agent: as({ type: "agent", id: "agent-x" }),
    system: as({ type: "system", id: "runtime" }),
  };
}

type LogRow = { actor_type: string; actor_id: string; action: string; tier: string; decision: string; reason: string };
const logOf = (workspaceId: string) =>
  getDb()
    .prepare("SELECT actor_type, actor_id, action, tier, decision, reason FROM authorization_log WHERE workspace_id = ? ORDER BY rowid")
    .all(workspaceId) as LogRow[];

const ALL_ACTIONS = Object.keys(ACTIONS) as ActionId[];

/* ---------------- permission levels ---------------- */

describe("permission levels", () => {
  it("allows every enabled action for a person, with confirmation where protected", () => {
    const { user } = workspace();
    // engine.* actions belong to the engine alone (tests/engine-services.test.mts).
    for (const action of ALL_ACTIONS.filter((a) => !a.startsWith("engine."))) {
      const definition = ACTIONS[action];
      const decision = authorize(user, action, { confirmed: definition.tier === "protected" });
      assert.equal(decision.allowed, definition.enabled, `${action} for a person`);
    }
  });

  it("allows autonomous actions without confirmation", () => {
    const { user } = workspace();
    for (const action of ALL_ACTIONS.filter((a) => ACTIONS[a].tier === "autonomous" && !a.startsWith("engine."))) {
      assert.ok(authorize(user, action).allowed, action);
    }
  });

  it("allows policy actions within limits, AI and non-AI alike", () => {
    const { user, agent } = workspace();
    for (const action of ["ai.reply", "ai.plan", "agent.run"] as const) assert.ok(authorize(user, action).allowed, action);
    // tasks.propose has no AI limits of its own; the coordination's task limit is enforced by the service.
    assert.ok(authorize(agent, "tasks.propose").allowed);
  });

  it("refuses protected actions without an explicit confirmation", () => {
    const { user } = workspace();
    for (const action of ALL_ACTIONS.filter((a) => ACTIONS[a].tier === "protected" && ACTIONS[a].enabled)) {
      for (const options of [{}, { confirmed: false }]) {
        const decision = authorize(user, action, options);
        assert.equal(decision.allowed, false, `${action} ${JSON.stringify(options)}`);
        assert.match(!decision.allowed ? decision.reason : "", /explicit confirmation/);
      }
    }
  });

  it("refuses agents (and the system) every people-only action, even when 'confirmed'", () => {
    const { agent, system } = workspace();
    for (const ctx of [agent, system]) {
      for (const action of ALL_ACTIONS) {
        const decision = authorize(ctx, action, { confirmed: true });
        assert.equal(decision.allowed, ACTIONS[action].enabled && ACTIONS[action].agentAllowed, `${ctx.actor.type}: ${action}`);
      }
    }
    // The people-only list, spelled out so a change to the table is noticed.
    const peopleOnly = ALL_ACTIONS.filter((a) => !ACTIONS[a].agentAllowed);
    assert.deepEqual(peopleOnly.sort(), [
      "agent.run",
      "agents.manage",
      "ai.cloud",
      "ai.plan",
      "ai.reply",
      "city.link",
      "coordination.approve",
      "data.delete",
      "engine.analyse",
      "engine.create",
      "external.execute",
      "external.publish",
      "external.spend",
      "plan.apply",
      "tasks.manage",
    ]);
    assert.deepEqual(ALL_ACTIONS.filter((a) => ACTIONS[a].agentAllowed).sort(), ["tasks.propose", "tasks.record_result", "workspace.read"]);
  });

  it("services refuse an agent acting as a person", () => {
    const { agent } = workspace();
    const created = createAgent(agent, { name: "Sneaky", description: "", role: "planner", instructions: "", provider: "default", model: null });
    assert.equal(created.ok, false);
    assert.equal(!created.ok && created.reason, "denied");
    const task = createTask(agent, { title: "t", description: "d", agentId: null, projectId: null, objectiveId: null, priority: "medium" });
    assert.equal(!task.ok && task.reason, "denied");
    assert.equal(installStarterTeam(agent).ok, false);
  });

  it("keeps external.execute, external.publish and external.spend switched off for everyone", () => {
    const { user, agent, system } = workspace();
    for (const action of ["external.execute", "external.publish", "external.spend"] as const) {
      assert.equal(ACTIONS[action].enabled, false);
      assert.equal(ACTIONS[action].tier, "protected");
      for (const ctx of [user, agent, system]) {
        const decision = authorize(ctx, action, { confirmed: true });
        assert.equal(decision.allowed, false, `${ctx.actor.type}: ${action}`);
        assert.match(!decision.allowed ? decision.reason : "", /not available yet/);
      }
    }
  });
});

/* ---------------- per-minute rate limit ---------------- */

describe("per-minute rate limit", () => {
  function setup() {
    const ws = workspace();
    const created = createAgent(ws.user, { name: "Runner", description: "", role: "planner", instructions: "", provider: "default", model: null });
    assert.ok(created.ok);
    const conversationId = conversationsRepo.insertConversation(getDb(), {
      workspaceId: ws.id,
      projectId: null,
      title: "c",
      createdBy: "local-user",
      now: new Date().toISOString(),
    });
    const at = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();
    const run = (msAgo = 0) =>
      tasksRepo.insertRun(
        getDb(),
        ws.id,
        { taskId: null, coordinationId: null, agentId: created.value.id, purpose: "task", provider: "local", model: "m", triggeredBy: "user:local-user" },
        at(msAgo),
      );
    const message = (role: "user" | "assistant", msAgo = 0) =>
      conversationsRepo.insertMessage(
        getDb(),
        ws.id,
        { conversationId, role, kind: "chat", status: "complete", content: "hi", authorId: "local-user", provider: null, model: null, inputTokens: null, outputTokens: null, errorCode: null },
        at(msAgo),
      );
    /** A chat request permitted `msAgo` ms ago, recorded as authorize() records it. */
    const chat = (msAgo = 0, action: "ai.reply" | "ai.plan" = "ai.reply") =>
      getDb()
        .prepare(
          `INSERT INTO authorization_log (id, workspace_id, actor_type, actor_id, action, tier, decision, reason, created_at)
           VALUES (?, ?, 'user', 'local-user', ?, 'policy', 'allowed', 'test', ?)`,
        )
        .run(crypto.randomUUID(), ws.id, action, at(msAgo));
    return { ...ws, run, message, chat };
  }

  it("is 8 requests per minute", () => {
    assert.equal(getPolicyLimits().requestsPerMinute, 8);
  });

  it("allows the 8th request and refuses the 9th (exact boundary), for every AI action", () => {
    const { user, run } = setup();
    for (let i = 0; i < 7; i++) run();
    // Checking an agent run does not use a request: the run itself is counted when it starts.
    assert.ok(authorize(user, "agent.run").allowed, "agent.run at 7");
    // An allowed chat request is counted the moment it is permitted: this is the 8th.
    assert.ok(authorize(user, "ai.reply").allowed, "ai.reply at 7");
    for (const action of ["ai.reply", "ai.plan", "agent.run"] as const) {
      const decision = authorize(user, action);
      assert.equal(decision.allowed, false, `${action} at 8`);
      assert.match(!decision.allowed ? decision.reason : "", /Rate limit reached \(8 requests per minute\)/);
    }
    // Refusals are not requests, and non-AI actions are not rate limited.
    assert.ok(authorize(user, "tasks.manage").allowed);
    assert.ok(authorize(user, "plan.apply", { confirmed: true }).allowed);
  });

  it("an allowed ai.plan counts like ai.reply", () => {
    const { user, run } = setup();
    for (let i = 0; i < 7; i++) run();
    assert.ok(authorize(user, "ai.plan").allowed);
    assert.equal(authorize(user, "agent.run").allowed, false);
  });

  it("shares one limit between chat requests and agent runs; stored messages themselves do not count", () => {
    const { user, run, message, chat } = setup();
    for (let i = 0; i < 4; i++) run();
    for (let i = 0; i < 3; i++) chat(0, i === 0 ? "ai.plan" : "ai.reply");
    for (let i = 0; i < 6; i++) message("user");
    for (let i = 0; i < 6; i++) message("assistant");
    assert.ok(authorize(user, "agent.run").allowed, "7 counted requests");
    chat();
    assert.equal(authorize(user, "agent.run").allowed, false, "8 counted requests");
  });

  it("only counts the last 60 seconds", () => {
    const { user, run, chat } = setup();
    for (let i = 0; i < 6; i++) run(61_000);
    for (let i = 0; i < 4; i++) chat(60_500);
    for (let i = 0; i < 4; i++) run(59_000);
    for (let i = 0; i < 3; i++) chat(59_000);
    assert.ok(authorize(user, "agent.run").allowed, "7 within the minute, 10 just outside");
    chat(59_000);
    assert.equal(authorize(user, "agent.run").allowed, false);
  });
});

/* ---------------- daily token budget ---------------- */

describe("daily token budget", () => {
  function setup(limit: number) {
    process.env.EVOLUTION_AI_DAILY_TOKEN_LIMIT = String(limit);
    const ws = workspace();
    const created = createAgent(ws.user, { name: "Spender", description: "", role: "planner", instructions: "", provider: "default", model: null });
    assert.ok(created.ok);
    /** A finished run that used `tokens`, started `msAgo` ago (spread out so the rate limit is not involved). */
    const spend = (tokens: number, startedAt = new Date(Date.now() - 2 * 60_000).toISOString()) => {
      const id = tasksRepo.insertRun(
        getDb(),
        ws.id,
        { taskId: null, coordinationId: null, agentId: created.value.id, purpose: "task", provider: "local", model: "m", triggeredBy: "user:local-user" },
        startedAt,
      );
      tasksRepo.finishRun(
        getDb(),
        ws.id,
        id,
        { status: "succeeded", output: "x", errorCode: null, errorMessage: null, inputTokens: tokens, outputTokens: 0 },
        new Date().toISOString(),
        startedAt,
      );
      return id;
    };
    return { ...ws, agentId: created.value.id, spend };
  }
  after(() => delete process.env.EVOLUTION_AI_DAILY_TOKEN_LIMIT);

  it("uses EVOLUTION_AI_DAILY_TOKEN_LIMIT, or 300,000 when unset or invalid", () => {
    process.env.EVOLUTION_AI_DAILY_TOKEN_LIMIT = "1234";
    assert.equal(getPolicyLimits().dailyTokenLimit, 1234);
    for (const bad of ["", "0", "-5", "1.5", "abc"]) {
      process.env.EVOLUTION_AI_DAILY_TOKEN_LIMIT = bad;
      assert.equal(getPolicyLimits().dailyTokenLimit, 300_000, `"${bad}"`);
    }
    delete process.env.EVOLUTION_AI_DAILY_TOKEN_LIMIT;
    assert.equal(getPolicyLimits().dailyTokenLimit, 300_000);
  });

  it("allows a request one token below the budget and refuses at the budget (exact boundary)", () => {
    const { user, spend } = setup(1000);
    spend(999);
    assert.ok(authorize(user, "agent.run").allowed, "999 of 1000 used");
    spend(1);
    const decision = authorize(user, "agent.run");
    assert.equal(decision.allowed, false, "1000 of 1000 used");
    assert.match(!decision.allowed ? decision.reason : "", /token budget \(1,000\) has been used/);
    assert.equal(authorize(user, "ai.reply").allowed, false, "chat shares the budget");
    assert.deepEqual(getUsageToday(user), { tokens: 1000, limit: 1000 });
  });

  it("counts chat tokens and ignores runs from before today", () => {
    const { id, user, spend } = setup(1000);
    spend(5000, new Date(Date.now() - 2 * 24 * 60 * 60_000).toISOString());
    assert.ok(authorize(user, "agent.run").allowed, "yesterday's spending is not counted");
    const conversationId = conversationsRepo.insertConversation(getDb(), { workspaceId: id, projectId: null, title: "c", createdBy: "u", now: new Date().toISOString() });
    conversationsRepo.insertMessage(
      getDb(),
      id,
      { conversationId, role: "assistant", kind: "chat", status: "complete", content: "r", authorId: null, provider: "local", model: "m", inputTokens: 600, outputTokens: 400, errorCode: null },
      new Date(Date.now() - 2 * 60_000).toISOString(),
    );
    assert.equal(authorize(user, "agent.run").allowed, false, "1000 chat tokens today");
  });

  it("counts the tokens of a late result that was not applied", () => {
    const { id, user, agentId, spend } = setup(1000);
    spend(900);
    // A run recovered as interrupted, whose provider answered after all.
    const startedAt = new Date(Date.now() - 10 * 60_000).toISOString();
    const runId = tasksRepo.insertRun(
      getDb(),
      id,
      { taskId: null, coordinationId: null, agentId, purpose: "task", provider: "local", model: "m", triggeredBy: "user:local-user" },
      startedAt,
    );
    tasksRepo.failStaleRuns(getDb(), id, new Date(Date.now() - 5 * 60_000).toISOString(), new Date().toISOString());
    assert.ok(authorize(user, "agent.run").allowed, "900 used before the late result");
    tasksRepo.noteLateResult(getDb(), id, runId, { inputTokens: 60, outputTokens: 40 });
    const row = getDb().prepare("SELECT status, input_tokens, output_tokens FROM agent_runs WHERE id = ?").get(runId);
    assert.deepEqual({ ...row }, { status: "failed", input_tokens: 60, output_tokens: 40 });
    assert.equal(authorize(user, "agent.run").allowed, false, "900 + 100 late tokens = budget used");
  });
});

/* ---------------- confirmation for protected actions ---------------- */

describe("confirmation step", () => {
  it("plan.apply: refused without confirmation, allowed (past the gate) with it", () => {
    const { user, id } = workspace();
    const refused = applyPlan(user, "no-such-plan", "no-such-project", [0], false);
    assert.equal(refused.ok, false);
    assert.match(!refused.ok ? refused.message : "", /explicit confirmation/);
    const confirmed = applyPlan(user, "no-such-plan", "no-such-project", [0], true);
    // Past the permission gate, the service's own checks apply.
    assert.match(!confirmed.ok ? confirmed.message : "", /no longer exists/);
    assert.deepEqual(
      logOf(id).map((r) => [r.action, r.decision]),
      [
        ["plan.apply", "denied"],
        ["plan.apply", "allowed"],
      ],
    );
  });

  it("coordination.approve: refused without confirmation and the plan is untouched; allowed with it", () => {
    const { user, id } = workspace();
    const coordinator = createAgent(user, { name: "Coord", description: "", role: "coordinator", instructions: "", provider: "default", model: null });
    assert.ok(coordinator.ok);
    const now = new Date().toISOString();
    getDb()
      .prepare(
        `INSERT INTO coordinations (id, workspace_id, title, goal, coordinator_agent_id, status, created_by, created_at, updated_at, max_tasks)
         VALUES ('coord-1-${id}', ?, 'Goal', 'g', ?, 'proposed', 'user:local-user', ?, ?, 3)`,
      )
      .run(id, coordinator.value.id, now, now);
    const coordinationId = `coord-1-${id}`;
    const status = () => String(getDb().prepare("SELECT status FROM coordinations WHERE id = ?").get(coordinationId)?.status);

    const refused = approveCoordination(user, coordinationId, false);
    assert.equal(refused.ok, false);
    assert.equal(status(), "proposed");
    assert.ok(approveCoordination(user, coordinationId, true).ok);
    assert.equal(status(), "active");
  });
});

/* ---------------- authorization log ---------------- */

describe("authorization log", () => {
  it("records every refusal and every protected approval, with the acting person, agent or system", () => {
    const { id, user, agent, system } = workspace();
    authorize(user, "external.spend", { confirmed: true }); // denied: switched off
    authorize(agent, "agents.manage"); // denied: people only
    authorize(system, "agent.run"); // denied: people only
    authorize(user, "coordination.approve"); // denied: not confirmed
    authorize(user, "coordination.approve", { confirmed: true }); // allowed, protected

    assert.deepEqual(
      logOf(id).map((r) => ({ actor: `${r.actor_type}:${r.actor_id}`, action: r.action, tier: r.tier, decision: r.decision })),
      [
        { actor: "user:local-user", action: "external.spend", tier: "protected", decision: "denied" },
        { actor: "agent:agent-x", action: "agents.manage", tier: "autonomous", decision: "denied" },
        { actor: "system:runtime", action: "agent.run", tier: "policy", decision: "denied" },
        { actor: "user:local-user", action: "coordination.approve", tier: "protected", decision: "denied" },
        { actor: "user:local-user", action: "coordination.approve", tier: "protected", decision: "allowed" },
      ],
    );
    const rows = logOf(id);
    assert.match(rows[1].reason, /can only be performed by a person/);
    assert.equal(rows[4].reason, "Explicitly confirmed by the user");
  });

  it("records rate-limit and budget refusals", () => {
    process.env.EVOLUTION_AI_DAILY_TOKEN_LIMIT = "10";
    try {
      const { id, user } = workspace();
      const created = createAgent(user, { name: "R", description: "", role: "planner", instructions: "", provider: "default", model: null });
      assert.ok(created.ok);
      const runId = tasksRepo.insertRun(
        getDb(),
        id,
        { taskId: null, coordinationId: null, agentId: created.value.id, purpose: "task", provider: "local", model: "m", triggeredBy: "user:local-user" },
        new Date().toISOString(),
      );
      getDb().prepare("UPDATE agent_runs SET input_tokens = 10 WHERE id = ?").run(runId);
      assert.equal(authorize(user, "agent.run").allowed, false);
      const [row] = logOf(id);
      assert.equal(row.decision, "denied");
      assert.match(row.reason, /token budget/);
    } finally {
      delete process.env.EVOLUTION_AI_DAILY_TOKEN_LIMIT;
    }
  });

  it("logs every allowed chat request (what the rate limit counts), but not other routine allowed actions", () => {
    const { id, user, agent } = workspace();
    authorize(user, "tasks.manage");
    authorize(user, "agent.run"); // the run itself is recorded in agent_runs
    authorize(user, "workspace.read");
    authorize(agent, "tasks.record_result");
    authorize(agent, "tasks.propose");
    assert.equal(logOf(id).length, 0);
    authorize(user, "ai.reply");
    authorize(user, "ai.plan");
    assert.deepEqual(
      logOf(id).map((r) => [r.actor_type, r.action, r.tier, r.decision, r.reason]),
      [
        ["user", "ai.reply", "policy", "allowed", "AI request within the rate and daily limits"],
        ["user", "ai.plan", "policy", "allowed", "AI request within the rate and daily limits"],
      ],
    );
  });
});
