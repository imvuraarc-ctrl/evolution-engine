// Task queue and agents: input checks, creating, assigning and queueing
// tasks (including inactive and archived agents), retry eligibility, agent
// configuration and status changes, the starter team, and whether two
// simultaneous requests can exceed the per-minute rate limit. The AI provider
// is a mocked fetch and the database is a temporary file.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { canRetry, TASK_LIMITS, validateTaskInput, type TaskStatus } from "@/lib/domain/agent-tasks";
import { AGENT_LIMITS, validateAgentInput, type AgentInput } from "@/lib/domain/agents";
import { getDb } from "@/server/db/connection";
import * as tasksRepo from "@/server/repositories/agent-tasks";
import * as agentsRepo from "@/server/repositories/agents";
import { insertObjective } from "@/server/repositories/objectives";
import { insertProject } from "@/server/repositories/projects";
import { createAgent, installStarterTeam, setAgentStatus, updateAgent } from "@/server/services/agents";
import { assignTask, createTask, queueTask, runTask } from "@/server/services/agent-tasks";
import { retryLastReply, sendMessage } from "@/server/services/intelligence";
import type { WorkspaceContext } from "@/server/workspace-context";

const form = (values: Record<string, string>) => new Map(Object.entries(values));

/* ---------------- pure: task input and retry ---------------- */

describe("validateTaskInput", () => {
  const valid = { title: "Write the brief", description: "A one-page brief", priority: "high" };

  it("accepts a valid task, trims text and turns empty ids into null", () => {
    const result = validateTaskInput(form({ ...valid, title: "  Write the brief  ", agentId: "", projectId: " ", objectiveId: "" }));
    assert.ok(result.ok);
    assert.deepEqual(result.data, { title: "Write the brief", description: "A one-page brief", agentId: null, projectId: null, objectiveId: null, priority: "high" });
  });

  it("defaults the priority to medium and keeps given ids", () => {
    const result = validateTaskInput(form({ title: "t", description: "d", agentId: "a1", projectId: "p1", objectiveId: "o1" }));
    assert.ok(result.ok);
    assert.equal(result.data.priority, "medium");
    assert.deepEqual([result.data.agentId, result.data.projectId, result.data.objectiveId], ["a1", "p1", "o1"]);
  });

  it("requires a title and a description (whitespace does not count)", () => {
    const result = validateTaskInput(form({ title: "   ", description: "" }));
    assert.equal(result.ok, false);
    assert.deepEqual(Object.keys(!result.ok ? result.fieldErrors : {}).sort(), ["description", "title"]);
  });

  it("enforces the title and description limits at their exact boundaries", () => {
    assert.ok(validateTaskInput(form({ ...valid, title: "x".repeat(TASK_LIMITS.title) })).ok);
    const longTitle = validateTaskInput(form({ ...valid, title: "x".repeat(TASK_LIMITS.title + 1) }));
    assert.ok(!longTitle.ok && longTitle.fieldErrors.title);
    assert.ok(validateTaskInput(form({ ...valid, description: "x".repeat(TASK_LIMITS.description) })).ok);
    const longDescription = validateTaskInput(form({ ...valid, description: "x".repeat(TASK_LIMITS.description + 1) }));
    assert.ok(!longDescription.ok && longDescription.fieldErrors.description);
  });

  it("refuses an unknown priority and non-string values", () => {
    const priority = validateTaskInput(form({ ...valid, priority: "asap" }));
    assert.ok(!priority.ok && priority.fieldErrors.priority);
    const notStrings = validateTaskInput({ get: (name: string) => (name === "title" ? 42 : name === "description" ? ["d"] : null) });
    assert.ok(!notStrings.ok && notStrings.fieldErrors.title && notStrings.fieldErrors.description);
  });
});

describe("canRetry", () => {
  it("allows only failed tasks with attempts left", () => {
    for (let attempts = 0; attempts < TASK_LIMITS.maxAttempts; attempts++) assert.ok(canRetry({ status: "failed", attempts }), `${attempts}`);
    assert.equal(canRetry({ status: "failed", attempts: TASK_LIMITS.maxAttempts }), false);
    for (const status of ["pending", "queued", "running", "completed", "cancelled"] as TaskStatus[]) {
      assert.equal(canRetry({ status, attempts: 0 }), false, status);
    }
  });
});

/* ---------------- pure: agent input ---------------- */

describe("validateAgentInput", () => {
  const valid = { name: "Ada", description: "Plans things", role: "planner", instructions: "", provider: "", model: "" };

  it("accepts a valid agent, defaulting the provider and leaving the model empty", () => {
    const result = validateAgentInput(form(valid));
    assert.ok(result.ok);
    assert.deepEqual(result.data, { name: "Ada", description: "Plans things", role: "planner", instructions: "", provider: "default", model: null });
  });

  it("accepts a pinned provider with a model ID", () => {
    const result = validateAgentInput(form({ ...valid, provider: "local", model: "qwen2.5:3b" }));
    assert.ok(result.ok);
    assert.deepEqual([result.data.provider, result.data.model], ["local", "qwen2.5:3b"]);
  });

  it("requires a name and enforces the length limits at their exact boundaries", () => {
    assert.ok(!validateAgentInput(form({ ...valid, name: "  " })).ok);
    assert.ok(validateAgentInput(form({ ...valid, name: "n".repeat(AGENT_LIMITS.name) })).ok);
    assert.ok(!validateAgentInput(form({ ...valid, name: "n".repeat(AGENT_LIMITS.name + 1) })).ok);
    assert.ok(validateAgentInput(form({ ...valid, description: "d".repeat(AGENT_LIMITS.description) })).ok);
    assert.ok(!validateAgentInput(form({ ...valid, description: "d".repeat(AGENT_LIMITS.description + 1) })).ok);
    assert.ok(validateAgentInput(form({ ...valid, instructions: "i".repeat(AGENT_LIMITS.instructions) })).ok);
    assert.ok(!validateAgentInput(form({ ...valid, instructions: "i".repeat(AGENT_LIMITS.instructions + 1) })).ok);
  });

  it("refuses an unknown role or provider, and a custom agent without instructions", () => {
    const role = validateAgentInput(form({ ...valid, role: "boss" }));
    assert.ok(!role.ok && role.fieldErrors.role);
    const provider = validateAgentInput(form({ ...valid, provider: "skynet" }));
    assert.ok(!provider.ok && provider.fieldErrors.provider);
    const custom = validateAgentInput(form({ ...valid, role: "custom" }));
    assert.ok(!custom.ok && custom.fieldErrors.instructions);
    assert.ok(validateAgentInput(form({ ...valid, role: "custom", instructions: "Do X" })).ok);
  });

  it("refuses a malformed model ID, and a model without a specific provider", () => {
    for (const model of ["-starts-with-dash", "has space", "semi;colon", "m".repeat(AGENT_LIMITS.model + 1)]) {
      const result = validateAgentInput(form({ ...valid, provider: "openai", model }));
      assert.ok(!result.ok && result.fieldErrors.model, model);
    }
    const noProvider = validateAgentInput(form({ ...valid, model: "gpt-x" }));
    assert.ok(!noProvider.ok && noProvider.fieldErrors.model);
  });
});

/* ---------------- services, with a fake local model ---------------- */

describe("task queue and agents (services)", () => {
  const savedEnv = { ...process.env };
  const realFetch = globalThis.fetch;
  let dir = "";
  let requests = 0;
  /** When set, the fake model answers with a 503 error. */
  let failing = false;
  let seq = 0;

  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), "ee-task-queue-test-"));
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
    globalThis.fetch = (async () => {
      requests++;
      await new Promise((resolve) => setTimeout(resolve, 20));
      if (failing) return new Response("model unavailable", { status: 503 });
      return new Response(
        JSON.stringify({
          model: "test-model",
          choices: [{ index: 0, message: { role: "assistant", content: "done" }, finish_reason: "stop" }],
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

  function workspace() {
    const id = `ws-queue-${++seq}`;
    requests = 0;
    failing = false;
    const now = new Date().toISOString();
    getDb().prepare("INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, id, now, now);
    const ctx: WorkspaceContext = { workspaceId: id, actor: { type: "user", id: "local-user" } };
    const agentInput = (name: string, role: AgentInput["role"] = "planner"): AgentInput => ({ name, description: "", role, instructions: "", provider: "default", model: null });
    const agent = (name: string, status: "active" | "inactive" | "archived" = "active", role: AgentInput["role"] = "planner") => {
      const created = createAgent(ctx, agentInput(name, role));
      assert.ok(created.ok);
      if (status !== "active") assert.ok(setAgentStatus(ctx, created.value.id, status).ok);
      return created.value.id;
    };
    const taskInput = (overrides: Partial<Parameters<typeof createTask>[1]> = {}) => ({
      title: "Brief",
      description: "Write it",
      agentId: null,
      projectId: null,
      objectiveId: null,
      priority: "medium" as const,
      ...overrides,
    });
    const task = (taskId: string) => tasksRepo.findTask(getDb(), id, taskId)!;
    const events = (entityId: string) => agentsRepo.listAgentEvents(getDb(), id, { entityId }).map((e) => e.action);
    return { id, ctx, agent, agentInput, taskInput, task, events };
  }

  /* ---- createTask ---- */

  it("createTask: creates a pending task with an event, assigned to an active or inactive agent", () => {
    const { ctx, agent, taskInput, task, events } = workspace();
    for (const status of ["active", "inactive"] as const) {
      const agentId = agent(`A-${status}`, status);
      const created = createTask(ctx, taskInput({ agentId }));
      assert.ok(created.ok, status);
      const stored = task(created.value.id);
      assert.deepEqual([stored.status, stored.agentId, stored.attempts, stored.createdBy], ["pending", agentId, 0, "user:local-user"]);
      assert.deepEqual(events(created.value.id), ["created"]);
    }
  });

  it("createTask: refuses an archived or missing agent, a missing project or objective, and a mismatched objective", () => {
    const { id, ctx, agent, taskInput } = workspace();
    const now = new Date().toISOString();
    const projectA = insertProject(getDb(), id, { name: "A", description: "", status: "active" }, now);
    const projectB = insertProject(getDb(), id, { name: "B", description: "", status: "active" }, now);
    const objectiveB = insertObjective(getDb(), id, { projectId: projectB.id, title: "Ob", description: "", status: "not_started", priority: "medium", deadline: null }, now);
    const cases: [Parameters<typeof taskInput>[0], string][] = [
      [{ agentId: agent("Gone", "archived") }, "agentId"],
      [{ agentId: "no-such-agent" }, "agentId"],
      [{ projectId: "no-such-project" }, "projectId"],
      [{ objectiveId: "no-such-objective" }, "objectiveId"],
      [{ projectId: projectA.id, objectiveId: objectiveB.id }, "objectiveId"],
    ];
    for (const [overrides, field] of cases) {
      const result = createTask(ctx, taskInput(overrides));
      assert.equal(result.ok, false, JSON.stringify(overrides));
      assert.ok(!result.ok && result.reason === "invalid" && result.fieldErrors[field as "agentId"], field);
    }
    assert.equal(Number(getDb().prepare("SELECT COUNT(*) AS n FROM agent_tasks WHERE workspace_id = ?").get(id)?.n), 0, "nothing created");
  });

  it("createTask: an objective sets the task's project", () => {
    const { id, ctx, taskInput, task } = workspace();
    const now = new Date().toISOString();
    const project = insertProject(getDb(), id, { name: "P", description: "", status: "active" }, now);
    const objective = insertObjective(getDb(), id, { projectId: project.id, title: "O", description: "", status: "not_started", priority: "medium", deadline: null }, now);
    const created = createTask(ctx, taskInput({ objectiveId: objective.id }));
    assert.ok(created.ok);
    assert.equal(task(created.value.id).projectId, project.id);
  });

  /* ---- assignTask ---- */

  it("assignTask: assigns active or inactive agents and unassigns; refuses archived and missing agents", () => {
    const { ctx, agent, taskInput, task, events } = workspace();
    const created = createTask(ctx, taskInput());
    assert.ok(created.ok);
    const taskId = created.value.id;
    const inactive = agent("Sleepy", "inactive");
    assert.ok(assignTask(ctx, taskId, inactive).ok);
    assert.equal(task(taskId).agentId, inactive);
    assert.ok(assignTask(ctx, taskId, agent("Awake")).ok);
    assert.ok(assignTask(ctx, taskId, null).ok);
    assert.equal(task(taskId).agentId, null);

    for (const bad of [agent("Archived", "archived"), "no-such-agent"]) {
      const result = assignTask(ctx, taskId, bad);
      assert.equal(result.ok, false);
      assert.match(!result.ok ? result.message : "", /existing, non-archived agent/);
    }
    assert.equal(task(taskId).agentId, null, "unchanged after refusals");
    assert.deepEqual(events(taskId).reverse(), ["created", "assigned", "assigned", "assigned"]);
  });

  it("assignTask: allowed for pending, queued and failed tasks; refused for running, completed and cancelled ones", () => {
    const { id, ctx, agent, taskInput } = workspace();
    const agentId = agent("Worker");
    for (const status of ["pending", "queued", "failed", "running", "completed", "cancelled"] as TaskStatus[]) {
      const created = createTask(ctx, taskInput({ agentId }));
      assert.ok(created.ok);
      getDb().prepare("UPDATE agent_tasks SET status = ? WHERE id = ? AND workspace_id = ?").run(status, created.value.id, id);
      const result = assignTask(ctx, created.value.id, null);
      assert.equal(result.ok, ["pending", "queued", "failed"].includes(status), status);
    }
    assert.equal(assignTask(ctx, "no-such-task", null).ok, false);
  });

  /* ---- queueTask ---- */

  it("queueTask: queues an assigned pending task; refuses unassigned, non-pending and missing tasks", () => {
    const { id, ctx, agent, taskInput, task, events } = workspace();
    const agentId = agent("Worker");
    const ready = createTask(ctx, taskInput({ agentId }));
    assert.ok(ready.ok);
    assert.ok(queueTask(ctx, ready.value.id).ok);
    const queued = task(ready.value.id);
    assert.equal(queued.status, "queued");
    assert.ok(queued.queuedAt);
    assert.deepEqual(events(ready.value.id), ["queued", "created"]);

    const again = queueTask(ctx, ready.value.id);
    assert.match(!again.ok ? again.message : "", /Only pending tasks can be queued \(this one is queued\)/);

    const unassigned = createTask(ctx, taskInput());
    assert.ok(unassigned.ok);
    const refused = queueTask(ctx, unassigned.value.id);
    assert.match(!refused.ok ? refused.message : "", /Assign an agent/);
    assert.equal(task(unassigned.value.id).status, "pending");

    for (const status of ["running", "completed", "failed", "cancelled"] as TaskStatus[]) {
      const created = createTask(ctx, taskInput({ agentId }));
      assert.ok(created.ok);
      getDb().prepare("UPDATE agent_tasks SET status = ? WHERE id = ? AND workspace_id = ?").run(status, created.value.id, id);
      assert.equal(queueTask(ctx, created.value.id).ok, false, status);
      assert.equal(task(created.value.id).status, status, `${status} unchanged`);
    }
    assert.equal(queueTask(ctx, "no-such-task").ok, false);
  });

  it("a task assigned to an inactive agent is not run, and stays as it was", async () => {
    const { ctx, agent, taskInput, task } = workspace();
    const created = createTask(ctx, taskInput({ agentId: agent("Sleepy", "inactive") }));
    assert.ok(created.ok);
    const outcome = await runTask(ctx, created.value.id);
    assert.equal(!outcome.ok && outcome.code, "agent_inactive");
    assert.deepEqual([task(created.value.id).status, task(created.value.id).attempts], ["pending", 0]);
    assert.equal(requests, 0);
  });

  /* ---- agents ---- */

  it("updateAgent: saves the configuration with an event; refuses a name another agent has (any case) and a missing agent", () => {
    const { id, ctx, agent, agentInput, events } = workspace();
    const ada = agent("Ada");
    agent("Grace");
    const updated = updateAgent(ctx, ada, { ...agentInput("Ada"), description: "New", provider: "local", model: "qwen2.5:3b", role: "researcher" });
    assert.ok(updated.ok);
    const stored = agentsRepo.findAgent(getDb(), id, ada)!;
    assert.deepEqual([stored.description, stored.provider, stored.model, stored.role], ["New", "local", "qwen2.5:3b", "researcher"]);
    assert.deepEqual(events(ada), ["configured", "created"]);

    assert.ok(updateAgent(ctx, ada, agentInput("ADA")).ok, "renaming to its own name in another case is fine");
    const clash = updateAgent(ctx, ada, agentInput("grace"));
    assert.ok(!clash.ok && clash.reason === "invalid" && clash.fieldErrors.name);
    assert.equal(agentsRepo.findAgent(getDb(), id, ada)!.name, "ADA");
    const missing = updateAgent(ctx, "no-such-agent", agentInput("X"));
    assert.ok(!missing.ok && missing.reason === "not_found");
  });

  it("createAgent: refuses a duplicate name in any case", () => {
    const { ctx, agent, agentInput } = workspace();
    agent("Ada");
    const duplicate = createAgent(ctx, agentInput("aDa"));
    assert.ok(!duplicate.ok && duplicate.reason === "invalid" && duplicate.fieldErrors.name);
  });

  it("setAgentStatus: moves between active, inactive and archived with one event per real change", () => {
    const { id, ctx, agent, events } = workspace();
    const ada = agent("Ada");
    const path: ("active" | "inactive" | "archived")[] = ["inactive", "active", "archived", "inactive", "archived", "active"];
    for (const status of path) {
      const result = setAgentStatus(ctx, ada, status);
      assert.ok(result.ok && result.value.status === status, status);
      assert.equal(agentsRepo.findAgent(getDb(), id, ada)!.status, status);
    }
    assert.ok(setAgentStatus(ctx, ada, "active").ok, "same status is a no-op");
    assert.deepEqual(events(ada).reverse(), ["created", ...path]);
    const missing = setAgentStatus(ctx, "no-such-agent", "inactive");
    assert.ok(!missing.ok && missing.reason === "not_found");
  });

  it("installStarterTeam: creates one agent per role once; running it twice creates nothing more", () => {
    const { id, ctx } = workspace();
    const first = installStarterTeam(ctx);
    assert.ok(first.ok);
    assert.deepEqual(first.created, ["Coordinator", "Architect", "Researcher", "Planner", "Developer", "Designer", "Tester"]);
    const second = installStarterTeam(ctx);
    assert.ok(second.ok);
    assert.deepEqual(second.created, []);
    const agents = agentsRepo.listAgents(getDb(), id);
    assert.equal(agents.length, 7);
    assert.ok(agents.every((a) => a.status === "active" && a.provider === "default" && a.instructions === ""));
  });

  it("installStarterTeam: fills only missing roles, replaces archived ones and avoids name clashes", () => {
    const { id, ctx, agent } = workspace();
    agent("My planner", "active", "planner");
    agent("Old tester", "archived", "tester");
    agent("Researcher", "inactive", "researcher"); // an inactive agent still covers its role
    agent("Architect", "active", "custom"); // takes the architect's default name
    const result = installStarterTeam(ctx);
    assert.ok(result.ok);
    assert.deepEqual(result.created, ["Coordinator", "Architect 2", "Developer", "Designer", "Tester"]);
    const tester = agentsRepo.listAgents(getDb(), id).filter((a) => a.role === "tester" && a.status !== "archived");
    assert.equal(tester.length, 1);
  });

  /* ---- rate limit under concurrency ---- */

  it("simultaneous agent runs cannot exceed the per-minute limit", async () => {
    const { id, ctx, agent, taskInput } = workspace();
    const agentId = agent("Busy");
    const ids = Array.from({ length: 10 }, (_, i) => {
      const created = createTask(ctx, taskInput({ title: `T${i}`, agentId }));
      assert.ok(created.ok);
      return created.value.id;
    });
    const outcomes = await Promise.all(ids.map((taskId) => runTask(ctx, taskId)));
    assert.equal(outcomes.filter((o) => o.ok && o.status === "completed").length, 8);
    assert.equal(outcomes.filter((o) => !o.ok && o.code === "denied").length, 2);
    assert.equal(requests, 8, "8 AI requests");
    assert.equal(Number(getDb().prepare("SELECT COUNT(*) AS n FROM agent_runs WHERE workspace_id = ?").get(id)?.n), 8);
  });

  it("simultaneous chat messages cannot exceed the per-minute limit", async () => {
    const { id, ctx } = workspace();
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) => sendMessage(ctx, null, { content: `Question ${i}`, mode: "ask", projectId: null })),
    );
    assert.equal(results.filter((r) => r.ok).length, 8);
    assert.equal(results.filter((r) => !r.ok && r.reason === "denied").length, 2);
    assert.equal(requests, 8);
    assert.equal(Number(getDb().prepare("SELECT COUNT(*) AS n FROM messages WHERE workspace_id = ? AND role = 'user'").get(id)?.n), 8);
  });

  it("a chat retry counts toward the per-minute limit like any other AI request", async () => {
    const { id, ctx } = workspace();
    failing = true;
    const sent = await sendMessage(ctx, null, { content: "Hello?", mode: "ask", projectId: null });
    assert.ok(sent.ok && sent.replyStatus === "error");
    const conversationId = sent.conversationId;
    // 1 message + 7 retries = 8 requests, all allowed even though each reply failed.
    for (let i = 0; i < 7; i++) {
      const retried = await retryLastReply(ctx, conversationId);
      assert.ok(retried.ok && retried.replyStatus === "error", `retry ${i + 1}`);
    }
    assert.equal(requests, 8);
    const refused = await retryLastReply(ctx, conversationId);
    assert.ok(!refused.ok && refused.reason === "denied", "the 9th request (a retry) is refused");
    assert.match(!refused.ok ? refused.message : "", /Rate limit reached/);
    assert.equal(requests, 8, "no request was sent");
    // The failed reply is still there to retry later, and only one person's message was ever stored.
    const messages = getDb().prepare("SELECT role, status FROM messages WHERE conversation_id = ? ORDER BY created_at").all(conversationId);
    assert.deepEqual(messages.map((m) => `${m.role}:${m.status}`), ["user:complete", "assistant:error"]);
    const allowed = getDb().prepare("SELECT COUNT(*) AS n FROM authorization_log WHERE workspace_id = ? AND decision = 'allowed' AND action = 'ai.reply'").get(id);
    assert.equal(Number(allowed?.n), 8);
  });

  it("a chat request refused because no provider is configured is not counted", async () => {
    const { id, ctx } = workspace();
    const saved = process.env.EVOLUTION_AI_PROVIDER;
    delete process.env.EVOLUTION_AI_PROVIDER;
    try {
      for (let i = 0; i < 9; i++) {
        const result = await sendMessage(ctx, null, { content: "Hi", mode: "ask", projectId: null });
        assert.ok(!result.ok && result.reason === "not_configured");
      }
    } finally {
      process.env.EVOLUTION_AI_PROVIDER = saved;
    }
    assert.equal(Number(getDb().prepare("SELECT COUNT(*) AS n FROM authorization_log WHERE workspace_id = ?").get(id)?.n), 0);
    const sent = await sendMessage(ctx, null, { content: "Now configured", mode: "ask", projectId: null });
    assert.ok(sent.ok, "the limit was not used up");
  });
});
