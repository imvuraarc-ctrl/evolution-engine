// The console frame's real data: the Companion Module shows only what the
// database and configuration really hold (absent values are null, never a
// placeholder), and the start-up checks report plainly without throwing.
// The database is a temporary file; the local model is a mocked fetch.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { getDb } from "@/server/db/connection";
import { getCompanionStatus, getHomeFacts, resetLocalCheckForTests, runStartupChecks } from "@/server/services/console";
import type { WorkspaceContext } from "@/server/workspace-context";

const savedEnv = { ...process.env };
let dir = "";
let seq = 0;

function setAI(env: Record<string, string>) {
  for (const key of Object.keys(process.env)) {
    if (/^(EVOLUTION_AI|LOCAL_AI_|ANTHROPIC_|OPENAI_|GEMINI_)/.test(key)) delete process.env[key];
  }
  Object.assign(process.env, env);
}

const LOCAL = {
  EVOLUTION_AI_PROVIDER: "local",
  LOCAL_AI_BASE_URL: "http://127.0.0.1:9/v1",
  LOCAL_AI_MODEL: "qwen2.5:3b",
  LOCAL_AI_CONTEXT_TOKENS: "8192",
};

function workspace(): WorkspaceContext {
  const id = `ws-console-${++seq}`;
  const now = new Date().toISOString();
  getDb().prepare("INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, id, now, now);
  return { workspaceId: id, actor: { type: "user", id: "local-user" } };
}

function addAgent(ctx: WorkspaceContext, name: string, status = "active"): string {
  const id = randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare("INSERT INTO agents (id, workspace_id, name, role, status, created_at, updated_at) VALUES (?, ?, ?, 'researcher', ?, ?, ?)")
    .run(id, ctx.workspaceId, name, status, now, now);
  return id;
}

function addRun(ctx: WorkspaceContext, agentId: string | null, status: string, startedAt: string, context?: [number, number]) {
  getDb()
    .prepare(
      `INSERT INTO agent_runs (id, workspace_id, agent_id, purpose, status, triggered_by, started_at, estimated_input_tokens, context_window)
       VALUES (?, ?, ?, 'task', ?, 'local-user', ?, ?, ?)`,
    )
    .run(randomUUID(), ctx.workspaceId, agentId, status, startedAt, context?.[0] ?? null, context?.[1] ?? null);
}

function addReply(ctx: WorkspaceContext, createdAt: string, context: [number, number]) {
  const conversation = randomUUID();
  getDb()
    .prepare("INSERT INTO conversations (id, workspace_id, title, created_at, updated_at) VALUES (?, ?, 'Chat', ?, ?)")
    .run(conversation, ctx.workspaceId, createdAt, createdAt);
  getDb()
    .prepare(
      `INSERT INTO messages (id, workspace_id, conversation_id, role, status, content, created_at, estimated_input_tokens, context_window)
       VALUES (?, ?, ?, 'assistant', 'complete', 'Hi', ?, ?, ?)`,
    )
    .run(randomUUID(), ctx.workspaceId, conversation, createdAt, context[0], context[1]);
}

before(() => {
  dir = mkdtempSync(path.join(tmpdir(), "ee-console-test-"));
  process.env.EVOLUTION_ENGINE_DB_PATH = path.join(dir, "test.sqlite");
});

beforeEach(() => {
  setAI(LOCAL);
  resetLocalCheckForTests();
});

after(() => {
  getDb().close();
  for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
  Object.assign(process.env, savedEnv);
  rmSync(dir, { recursive: true, force: true });
});

describe("Companion status", () => {
  it("a fresh workspace: nothing running, no context row, budget at zero, model name only (no reachability claim)", async () => {
    const status = await getCompanionStatus(workspace());
    assert.equal(status.running, null);
    assert.equal(status.context, null);
    assert.equal(status.budget.used, 0);
    assert.ok(status.budget.limit > 0);
    assert.deepEqual(status.model, { name: "qwen2.5:3b" });
  });

  it("shows the run in progress with its agent's name, and nothing once it has finished", async () => {
    const ctx = workspace();
    const agent = addAgent(ctx, "Researcher");
    addRun(ctx, agent, "succeeded", "2026-01-01T10:00:00.000Z");
    assert.equal((await getCompanionStatus(ctx)).running, null);
    addRun(ctx, agent, "running", "2026-01-01T10:05:00.000Z");
    assert.deepEqual((await getCompanionStatus(ctx)).running, { agent: "Researcher", startedAt: "2026-01-01T10:05:00.000Z" });
  });

  it("context comes from the newest AI call, whether a Lab reply or an agent run", async () => {
    const ctx = workspace();
    addRun(ctx, null, "succeeded", "2026-01-01T10:00:00.000Z", [5_980, 8_192]);
    addReply(ctx, "2026-01-01T09:00:00.000Z", [1_000, 8_192]);
    assert.deepEqual((await getCompanionStatus(ctx)).context, { input: 5_980, window: 8_192 });
    addReply(ctx, "2026-01-01T11:00:00.000Z", [2_310, 8_192]);
    assert.deepEqual((await getCompanionStatus(ctx)).context, { input: 2_310, window: 8_192 });
  });

  it("no AI provider: no model row at all", async () => {
    setAI({});
    assert.equal((await getCompanionStatus(workspace())).model, null);
  });

  it("reachability appears only after the start-up check has asked the local model", async () => {
    const ctx = workspace();
    assert.equal((await getCompanionStatus(ctx)).model?.reachable, undefined);
    await runStartupChecks((async () => new Response("{}", { status: 200 })) as typeof fetch);
    assert.equal((await getCompanionStatus(ctx)).model?.reachable, true);
    await runStartupChecks((async () => {
      throw new TypeError("connection refused");
    }) as typeof fetch);
    assert.equal((await getCompanionStatus(ctx)).model?.reachable, false);
  });

  it("a cloud model is never checked and never claims to be reachable", async () => {
    setAI({ EVOLUTION_AI_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "test-key-not-real" });
    let called = false;
    const checks = await runStartupChecks((async () => {
      called = true;
      return new Response("{}");
    }) as typeof fetch);
    assert.equal(called, false);
    assert.deepEqual(checks.map((c) => c.id), ["database", "provider"]);
    assert.equal((await getCompanionStatus(workspace())).model?.reachable, undefined);
  });
});

describe("start-up checks", () => {
  it("all pass with a reachable local model, and ask its /models endpoint", async () => {
    let asked = "";
    const checks = await runStartupChecks((async (url: string | URL | Request) => {
      asked = String(url);
      return new Response("{}", { status: 200 });
    }) as typeof fetch);
    assert.equal(asked, "http://127.0.0.1:9/v1/models");
    assert.deepEqual(
      checks.map((c) => [c.label, c.ok, c.result]),
      [
        ["Database", true, "OK"],
        ["AI provider", true, "Local model"],
        ["Local model", true, "Ready"],
      ],
    );
  });

  it("an unreachable local model is said plainly, with what to do, and nothing throws", async () => {
    const checks = await runStartupChecks((async () => new Response("", { status: 503 })) as typeof fetch);
    const local = checks.find((c) => c.id === "local_model");
    assert.equal(local?.ok, false);
    assert.equal(local?.result, "Offline");
    assert.match(local?.help ?? "", /did not answer.*Start Ollama.*Everything else works/);
  });

  it("no provider configured: says so and skips the model check", async () => {
    setAI({});
    const checks = await runStartupChecks((async () => new Response("{}")) as typeof fetch);
    assert.deepEqual(checks.map((c) => [c.id, c.ok, c.result]), [
      ["database", true, "OK"],
      ["provider", false, "Not set up"],
    ]);
  });
});

describe("home facts", () => {
  it("counts agents (archived excluded) and finds the latest activity", async () => {
    const ctx = workspace();
    addAgent(ctx, "A");
    addAgent(ctx, "B", "inactive");
    addAgent(ctx, "C", "archived");
    const facts = await getHomeFacts(ctx);
    assert.deepEqual(facts.agents, { total: 2, active: 1 });
    assert.equal(facts.lastActivityAt, null);
    assert.equal(facts.requests.used, 0);
  });
});

describe("requests this minute (Settings)", () => {
  it("counts chat requests and agent runs from the last 60 seconds only, against the limit", async () => {
    const ctx = workspace();
    const log = (action: string, decision: string, secondsAgo: number) =>
      getDb()
        .prepare(
          `INSERT INTO authorization_log (id, workspace_id, actor_type, actor_id, action, tier, decision, reason, created_at)
           VALUES (?, ?, 'user', 'local-user', ?, 'policy', ?, 'test', ?)`,
        )
        .run(randomUUID(), ctx.workspaceId, action, decision, new Date(Date.now() - secondsAgo * 1000).toISOString());
    log("ai.reply", "allowed", 10);
    log("ai.plan", "allowed", 30);
    log("ai.reply", "denied", 5); // refused: not counted
    log("ai.reply", "allowed", 90); // older than a minute
    addRun(ctx, null, "succeeded", new Date(Date.now() - 20_000).toISOString());
    const { requests } = await getHomeFacts(ctx);
    assert.equal(requests.used, 3);
    assert.equal(requests.limit, 8);
  });
});

describe("Lab replies in progress", () => {
  it("show as Evolution Lab working only while the model request is open, and clear even when it fails", async () => {
    const { trackReply } = await import("@/server/services/work-in-progress");
    const ctx = workspace();
    let release!: () => void;
    const held = trackReply(ctx.workspaceId, () => new Promise<string>((resolve) => (release = () => resolve("done"))));
    const during = await getCompanionStatus(ctx);
    assert.equal(during.running?.agent, "Evolution Lab");
    release();
    await held;
    assert.equal((await getCompanionStatus(ctx)).running, null);

    await assert.rejects(trackReply(ctx.workspaceId, async () => {
      throw new Error("model unavailable");
    }));
    assert.equal((await getCompanionStatus(ctx)).running, null);
    // Another workspace never sees this one's work.
    const other = workspace();
    let releaseOther!: () => void;
    const otherHeld = trackReply(other.workspaceId, () => new Promise<void>((resolve) => (releaseOther = resolve)));
    assert.equal((await getCompanionStatus(ctx)).running, null);
    releaseOther();
    await otherHeld;
  });
});
