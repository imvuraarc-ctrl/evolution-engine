// Context-window management and token budgeting: the estimator and planner
// on their own, provider configuration, every AI request path (Lab chat, Lab
// plan, agent task, coordinator proposal, coordinator report) against a
// mocked local model, and migration v5 on temporary databases.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, describe, it } from "node:test";
import {
  CALIBRATED_CHARS_PER_TOKEN,
  ESTIMATE_SAFETY_MARGIN,
  REPLY_FLOORS,
  estimatePromptTokens,
  estimateTokens,
  planBudget,
  requiredPart,
  shortenWithMarker,
  shrinkablePart,
  TOKEN_BUDGET,
  workspaceSnapshotPart,
  type BudgetTurn,
} from "@/lib/domain/token-budget";
import { getProviderFor } from "@/server/ai";
import { DEFAULT_CONTEXT_TOKENS, describeConfiguration, parseContextTokens } from "@/server/ai/config";
import { getDb } from "@/server/db/connection";
import { LATEST_SCHEMA_VERSION, migrate } from "@/server/db/migrations";
import * as tasksRepo from "@/server/repositories/agent-tasks";
import * as conversationsRepo from "@/server/repositories/conversations";
import * as coordinationsRepo from "@/server/repositories/coordinations";
import { createAgent } from "@/server/services/agents";
import { retryTask, runReadyTasks, runTask } from "@/server/services/agent-tasks";
import { approveCoordination, consolidateReport, createCoordination, proposeTasks, runNextBatch } from "@/server/services/coordination";
import { sendMessage } from "@/server/services/intelligence";
import type { WorkspaceContext } from "@/server/workspace-context";

const MARKER = "[Shortened to fit the model's context window";

/* ---------------- estimator ---------------- */

describe("token estimator", () => {
  it("counts about one token per four characters, rounding up (the live calibration)", () => {
    assert.equal(CALIBRATED_CHARS_PER_TOKEN, 4);
    assert.equal(ESTIMATE_SAFETY_MARGIN, 0.15);
    assert.equal(estimateTokens(""), 0);
    assert.equal(estimateTokens("abcd"), 1);
    assert.equal(estimateTokens("abcde"), 2);
    assert.equal(estimateTokens("x".repeat(4001)), 1001);
  });

  it("adds per-message overhead and the 15% safety margin", () => {
    assert.equal(estimatePromptTokens("", []), Math.ceil(TOKEN_BUDGET.perMessageTokens * 1.15));
    const system = "s".repeat(400);
    const messages = [{ content: "u".repeat(800) }];
    assert.equal(estimatePromptTokens(system, messages), Math.ceil((100 + 200 + 2 * TOKEN_BUDGET.perMessageTokens) * 1.15));
  });

  it("still estimates above the densest English measured live (4.4 characters per token)", () => {
    const english = "The coordinator reviews each result and writes a short, practical report for the person. ".repeat(40);
    const measuredWorstCase = english.length / 4.4;
    assert.ok(estimatePromptTokens(english, []) > measuredWorstCase * 1.2, "at least 20% above the real count");
  });
});

/* ---------------- planner ---------------- */

describe("budget planner", () => {
  const RULES = "RULES: never shorten me. ".repeat(20);

  it("leaves a prompt that fits untouched and allows the full policy reply when there is room", () => {
    const plan = planBudget({
      contextWindow: 8192,
      maxReplyTokens: 2048,
      system: [requiredPart(RULES), workspaceSnapshotPart("Projects: one")],
      user: [requiredPart("Hello")],
    });
    assert.ok(plan.ok);
    assert.equal(plan.system, `${RULES}\n\n<workspace_snapshot>\nProjects: one\n</workspace_snapshot>`);
    assert.deepEqual(plan.messages, [{ role: "user", content: "Hello" }]);
    assert.equal(plan.maxOutputTokens, 2048);
    assert.deepEqual(plan.diagnostics.notes, []);
    assert.equal(plan.diagnostics.promptChars, plan.system.length + "Hello".length);
    assert.equal(plan.diagnostics.estimatedInputTokens, estimatePromptTokens(plan.system, plan.messages));
  });

  it("never shortens required parts; shrinkable parts are shortened with a visible marker", () => {
    const task = "TASK: write the launch checklist. ".repeat(30);
    const plan = planBudget({
      contextWindow: 4096,
      maxReplyTokens: 4096,
      system: [requiredPart(RULES), workspaceSnapshotPart("snapshot line\n".repeat(800))],
      user: [requiredPart(task), shrinkablePart("result of “A”", "R".repeat(9000), "\n\n### A\n")],
    });
    assert.ok(plan.ok);
    assert.ok(plan.system.startsWith(RULES), "rules intact");
    assert.ok(plan.messages.at(-1)!.content.startsWith(task), "task intact");
    assert.ok(plan.system.includes(MARKER) && plan.system.includes("workspace snapshot"));
    assert.ok(plan.messages.at(-1)!.content.includes(`${MARKER}: result of “A”`));
    assert.equal(plan.diagnostics.notes.length, 2);
    assert.match(plan.diagnostics.notes.join(" "), /Shortened workspace snapshot: kept [\d,]+ of 11,200 characters/);
    assert.match(plan.diagnostics.notes.join(" "), /Shortened result of “A”: kept [\d,]+ of 9,000 characters/);
  });

  it("keeps small shrinkable parts whole and shortens the large one", () => {
    const plan = planBudget({
      contextWindow: 4096,
      maxReplyTokens: 4096,
      system: [requiredPart(RULES)],
      user: [shrinkablePart("small", "s".repeat(300)), shrinkablePart("large", "L".repeat(20000))],
    });
    assert.ok(plan.ok);
    const content = plan.messages[0].content;
    assert.ok(content.includes("s".repeat(300)) && !content.includes(`${MARKER}: small`));
    assert.ok(content.includes(`${MARKER}: large`));
  });

  it("drops the oldest conversation turns first and says so", () => {
    const history: BudgetTurn[] = [];
    for (let i = 0; i < 20; i++) {
      history.push({ role: "user", content: `Q${i} ${"q".repeat(1500)}` });
      history.push({ role: "assistant", content: `A${i} ${"a".repeat(1500)}` });
    }
    const plan = planBudget({
      contextWindow: 4096,
      maxReplyTokens: 2048,
      system: [requiredPart(RULES), workspaceSnapshotPart("Projects: one")],
      history,
      historyOmitted: 3,
      user: [requiredPart("Latest question")],
    });
    assert.ok(plan.ok);
    assert.equal(plan.messages.at(-1)!.content, "Latest question");
    assert.equal(plan.messages[0].role, "user", "history still starts with a user turn");
    assert.ok(plan.messages.some((m) => m.content.startsWith("A19")), "newest turns kept");
    assert.ok(!plan.messages.some((m) => m.content.startsWith("Q0 ")), "oldest turns dropped");
    const kept = plan.messages.length - 1;
    const dropped = 3 + history.length - kept;
    assert.ok(plan.system.includes(`[Earlier conversation shortened: ${dropped} older messages were left out`));
    assert.ok(plan.diagnostics.notes.includes(`Left out ${dropped} older conversation messages.`));
    assert.ok(!plan.system.includes(MARKER), "history goes before the snapshot is shortened");
  });

  it("always reserves reply tokens within the window, between the minimum and the policy limit", () => {
    for (const window of [1024, 2048, 4096, 8192, 32768]) {
      for (const policy of [256, 2048, 4096]) {
        for (const size of [0, 1000, 5000, 20000, 80000]) {
          const plan = planBudget({
            contextWindow: window,
            maxReplyTokens: policy,
            system: [requiredPart("Rules."), workspaceSnapshotPart("w".repeat(size))],
            user: [requiredPart("Task."), shrinkablePart("dependency", "d".repeat(size))],
          });
          assert.ok(plan.ok, `fits: window ${window}, policy ${policy}, size ${size}`);
          const { estimatedInputTokens, replyTokenLimit } = plan.diagnostics;
          assert.equal(replyTokenLimit, plan.maxOutputTokens);
          assert.ok(estimatedInputTokens + plan.maxOutputTokens <= window, "prompt + reply within the window");
          assert.ok(plan.maxOutputTokens <= policy, "never above policy");
          assert.ok(plan.maxOutputTokens >= Math.min(TOKEN_BUDGET.minReplyTokens, policy), "never below the minimum reply");
          assert.equal(estimatedInputTokens, estimatePromptTokens(plan.system, plan.messages), "estimate matches what is sent");
        }
      }
    }
  });

  it("refuses with context_overflow when the required parts cannot fit with a minimum reply", () => {
    const plan = planBudget({
      contextWindow: 1024,
      maxReplyTokens: 4096,
      system: [requiredPart(RULES), workspaceSnapshotPart("w".repeat(5000))],
      user: [requiredPart("x".repeat(3000))],
    });
    assert.equal(plan.ok, false);
    assert.ok(!plan.ok);
    assert.equal(plan.code, "context_overflow");
    assert.match(plan.message, /too large for the model's context window of 1,024 tokens/);
    assert.equal(plan.diagnostics.replyTokenLimit, null);
    assert.equal(plan.diagnostics.contextWindow, 1024);
    assert.ok(plan.diagnostics.estimatedInputTokens + TOKEN_BUDGET.minReplyTokens > 1024);
  });

  it("is deterministic", () => {
    const request = {
      contextWindow: 4096,
      maxReplyTokens: 4096,
      system: [requiredPart(RULES), workspaceSnapshotPart("w\n".repeat(4000))],
      user: [requiredPart("Task"), shrinkablePart("dep", "d".repeat(12000))],
    };
    assert.deepEqual(JSON.stringify(planBudget(request)), JSON.stringify(planBudget(request)));
  });

  it("CHARLIE: drops exactly the oldest pair that must go, counting the shortening note", () => {
    // Sizes from the live 2,048-window pressure test: ~1,121-character Lab rules, three ~700-character messages.
    const history: BudgetTurn[] = [
      { role: "user", content: `ALPHA ${"a".repeat(679)}` },
      { role: "assistant", content: "r".repeat(97) },
      { role: "user", content: `BRAVO ${"b".repeat(679)}` },
      { role: "assistant", content: "s".repeat(86) },
    ];
    const request = {
      contextWindow: 2048,
      maxReplyTokens: 2048,
      replyFloor: REPLY_FLOORS.chat,
      system: [requiredPart("L".repeat(1121))],
      history,
      user: [requiredPart(`CHARLIE ${"c".repeat(749)}`)],
    };
    // Keeping everything would leave less than the reply floor…
    const everything = estimatePromptTokens("L".repeat(1121), [...history, { content: request.user[0].text }]);
    assert.ok(everything + REPLY_FLOORS.chat > 2048, "the full history really does not fit");

    const plan = planBudget(request);
    assert.ok(plan.ok);
    // ALPHA and its reply dropped; BRAVO, its reply and CHARLIE kept.
    assert.deepEqual(
      plan.messages.map((m) => [m.role, m.content.slice(0, 7)]),
      [
        ["user", "BRAVO b"],
        ["assistant", "sssssss"],
        ["user", "CHARLIE"],
      ],
    );
    assert.ok(plan.system.includes("[Earlier conversation shortened: 2 older messages were left out"));
    assert.deepEqual(plan.diagnostics.notes, ["Left out 2 older conversation messages."]);
    // …and the note is part of the estimate that had to fit.
    assert.equal(plan.diagnostics.estimatedInputTokens, estimatePromptTokens(plan.system, plan.messages));
    assert.ok(plan.diagnostics.estimatedInputTokens + REPLY_FLOORS.chat <= 2048);
  });

  it("shrinks the reply allowance to the floor before cutting any content", () => {
    const base = {
      contextWindow: 8192,
      maxReplyTokens: 4096,
      replyFloor: REPLY_FLOORS.coordinationReport,
      system: [requiredPart("Rules.")],
    };
    // ~5,000 tokens of results: does not fit with the full 4,096 reply, does fit with a smaller one.
    const medium = planBudget({ ...base, user: [shrinkablePart("results", "m".repeat(17000))] });
    assert.ok(medium.ok);
    assert.deepEqual(medium.diagnostics.notes, [], "nothing cut");
    assert.ok(medium.maxOutputTokens < 4096 && medium.maxOutputTokens > REPLY_FLOORS.coordinationReport, "reply gave way instead");
    assert.equal(medium.maxOutputTokens, 8192 - medium.diagnostics.estimatedInputTokens);

    // ~7,500 tokens: content must be cut, but only down to what leaves the floor.
    const large = planBudget({ ...base, user: [shrinkablePart("results", "l".repeat(26000))] });
    assert.ok(large.ok);
    assert.match(large.diagnostics.notes.join(" "), /Shortened results/);
    assert.ok(large.maxOutputTokens >= REPLY_FLOORS.coordinationReport, "reply kept at least the floor");
    assert.ok(large.maxOutputTokens < REPLY_FLOORS.coordinationReport + 100, "and content kept everything else");
  });

  it("uses each path's floor, and goes below a floor only for protected parts (never below 512)", () => {
    assert.deepEqual(REPLY_FLOORS, { chat: 1024, plan: 1536, task: 1024, coordinationPlan: 1024, coordinationReport: 1536 });
    const content = [shrinkablePart("results", "x".repeat(40000))];
    for (const floor of [REPLY_FLOORS.task, REPLY_FLOORS.coordinationReport]) {
      const plan = planBudget({ contextWindow: 8192, maxReplyTokens: 4096, replyFloor: floor, system: [requiredPart("Rules.")], user: content });
      assert.ok(plan.ok);
      assert.ok(plan.maxOutputTokens >= floor && plan.maxOutputTokens < floor + 100, `floor ${floor} respected`);
    }
    // Protected parts that leave only ~700 tokens: the floor gives way, the 512 minimum does not.
    const tight = planBudget({ contextWindow: 4096, maxReplyTokens: 4096, replyFloor: 1536, system: [requiredPart("R".repeat(11500))], user: [requiredPart("Task.")] });
    assert.ok(tight.ok);
    assert.ok(tight.maxOutputTokens >= TOKEN_BUDGET.minReplyTokens && tight.maxOutputTokens < 1536);
    // A floor above the policy limit is capped by the policy limit.
    const capped = planBudget({ contextWindow: 8192, maxReplyTokens: 700, replyFloor: 1536, system: [requiredPart("Rules.")], user: content });
    assert.ok(capped.ok);
    assert.equal(capped.maxOutputTokens, 700);
  });

  it("Lab refusal names the message and gives a character limit that really fits", () => {
    const rules = [requiredPart("L".repeat(1121)), workspaceSnapshotPart("Projects: none")];
    const refused = planBudget({ contextWindow: 2048, maxReplyTokens: 2048, subject: "lab", system: rules, user: [requiredPart("w".repeat(7253))] });
    assert.equal(refused.ok, false);
    assert.ok(!refused.ok);
    const match = /a message can be about ([\d,]+) characters at most; yours has 7,253\./.exec(refused.message);
    assert.ok(match, refused.message);
    assert.match(refused.message, /^Your message is too long for the current model\./);
    const limit = Number(match[1].replace(/,/g, ""));
    assert.ok(limit > 3000 && limit < 7253);
    const atLimit = planBudget({ contextWindow: 2048, maxReplyTokens: 2048, subject: "lab", system: rules, user: [requiredPart("w".repeat(limit))] });
    assert.ok(atLimit.ok, "a message at the stated limit is accepted");
    // Agent paths keep the agent wording.
    const agent = planBudget({ contextWindow: 1024, maxReplyTokens: 4096, system: rules, user: [requiredPart("w".repeat(7253))] });
    assert.ok(!agent.ok);
    assert.match(agent.message, /required parts \(instructions, task and output rules\)/);
  });

  it("shortenWithMarker leaves text that fits unchanged and cuts at a nearby line break", () => {
    assert.equal(shortenWithMarker("short", 100, "x"), "short");
    const text = `${"a".repeat(95)}\n${"b".repeat(50)}`;
    const cut = shortenWithMarker(text, 100, "notes");
    assert.ok(cut.startsWith(`${"a".repeat(95)}\n${MARKER}: notes — included the first 95 of 146 characters.]`));
  });
});

/* ---------------- configuration ---------------- */

describe("context-window configuration", () => {
  it("parses *_CONTEXT_TOKENS: unset uses the default; out-of-range or non-numeric values are invalid", () => {
    assert.deepEqual(parseContextTokens(null, 4096), { ok: true, tokens: 4096 });
    assert.deepEqual(parseContextTokens("8192", 4096), { ok: true, tokens: 8192 });
    for (const bad of ["abc", "0", "1023", "8192.5", "-4096", "2000001"]) {
      assert.deepEqual(parseContextTokens(bad, 4096), { ok: false }, bad);
    }
    assert.equal(DEFAULT_CONTEXT_TOKENS.local, 4096);
  });

  it("gives the local provider 4096 by default, honours LOCAL_AI_CONTEXT_TOKENS and reports an invalid value", () => {
    const saved = { ...process.env };
    try {
      for (const key of Object.keys(process.env)) {
        if (/^(EVOLUTION_|LOCAL_AI_|ANTHROPIC_|OPENAI_|GEMINI_)/.test(key)) delete process.env[key];
      }
      Object.assign(process.env, { EVOLUTION_AI_PROVIDER: "local", LOCAL_AI_BASE_URL: "http://127.0.0.1:9/v1", LOCAL_AI_MODEL: "m" });
      const byDefault = getProviderFor(null, null);
      assert.ok(byDefault.ok);
      assert.equal(byDefault.provider.contextWindow, 4096);

      process.env.LOCAL_AI_CONTEXT_TOKENS = "8192";
      const set = getProviderFor(null, null);
      assert.ok(set.ok);
      assert.equal(set.provider.contextWindow, 8192);

      process.env.LOCAL_AI_CONTEXT_TOKENS = "lots";
      assert.equal(getProviderFor(null, null).ok, false);
      const config = describeConfiguration();
      assert.equal(config.active, null);
      assert.match(config.issue ?? "", /LOCAL_AI_CONTEXT_TOKENS/);
    } finally {
      for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
      Object.assign(process.env, saved);
    }
  });
});

/* ---------------- every request path, with a fake local model ---------------- */

type Body = { messages: { role: string; content: string }[]; max_tokens?: number; response_format?: unknown };
type Reply = { content: string; finish?: string };

describe("budgeted requests with a fake local model", () => {
  const savedEnv = { ...process.env };
  const realFetch = globalThis.fetch;
  let dir = "";
  let requests: Body[] = [];
  let respond: (body: Body) => Reply = () => ({ content: "ok" });

  const promptOf = (body: Body) => body.messages.filter((m) => m.role === "user").at(-1)?.content ?? "";
  const systemOf = (body: Body) => body.messages.find((m) => m.role === "system")?.content ?? "";
  const charsOf = (body: Body) => body.messages.reduce((n, m) => n + m.content.length, 0);
  const titleIn = (prompt: string) => /^Task: (.*)$/m.exec(prompt)?.[1] ?? "?";
  const setWindow = (tokens: string | null) => {
    if (tokens === null) delete process.env.LOCAL_AI_CONTEXT_TOKENS;
    else process.env.LOCAL_AI_CONTEXT_TOKENS = tokens;
  };

  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), "ee-budget-test-"));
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
      const body = JSON.parse(String(init.body)) as Body;
      requests.push(body);
      const reply = respond(body);
      return new Response(
        JSON.stringify({
          model: "test-model",
          choices: [{ index: 0, message: { role: "assistant", content: reply.content }, finish_reason: reply.finish ?? "stop" }],
          usage: { prompt_tokens: 1234, completion_tokens: 56 },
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

  /** A fresh workspace per test keeps the per-workspace rate limit out of the way. */
  function workspace(name: string) {
    requests = [];
    setWindow(null);
    respond = (body) => ({ content: `RESULT-OF[${titleIn(promptOf(body))}]` });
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

  function addTask(ctx: WorkspaceContext, agentId: string, title: string, description: string, dependsOn: string[] = []) {
    const db = getDb();
    const id = tasksRepo.insertTask(
      db,
      ctx.workspaceId,
      { title, description, agentId, projectId: null, objectiveId: null, priority: "medium", coordinationId: null, createdBy: "user:local-user" },
      new Date().toISOString(),
    );
    for (const dep of dependsOn) tasksRepo.addDependency(db, id, dep);
    return id;
  }
  const lastRun = (ctx: WorkspaceContext, filter: { taskId?: string; coordinationId?: string }) =>
    tasksRepo.listRuns(getDb(), ctx.workspaceId, { ...filter, limit: 1 })[0];
  const lastAssistant = (ctx: WorkspaceContext, conversationId: string) =>
    getDb()
      .prepare(
        "SELECT * FROM messages WHERE workspace_id = ? AND conversation_id = ? AND role = 'assistant' ORDER BY created_at DESC, rowid DESC LIMIT 1",
      )
      .get(ctx.workspaceId, conversationId)!;

  /** The recorded budget matches the request actually sent. */
  function assertMatchesRequest(
    budget: { estimatedInputTokens: number | null; contextWindow: number | null; replyTokenLimit: number | null; promptChars: number | null },
    body: Body,
    window: number,
  ) {
    assert.equal(budget.contextWindow, window);
    assert.equal(body.max_tokens, budget.replyTokenLimit, "max_tokens sent = recorded reply allowance");
    assert.equal(budget.promptChars, charsOf(body), "recorded prompt characters = characters sent");
    assert.ok(budget.estimatedInputTokens! + budget.replyTokenLimit! <= window, "prompt + reply within the window");
  }

  it("agent task: a long dependency result is shortened with a marker when the window is small (2048)", async () => {
    const { ctx, plannerId } = workspace("ws-task");
    // At 4096 the policy-capped handoff (6,000 characters) now fits; 2048 forces a budget cut.
    setWindow("2048");
    const a = addTask(ctx, plannerId, "Research A", "Collect the facts.");
    const b = addTask(ctx, plannerId, "Plan B", "Turn A's facts into a plan.", [a]);
    const longResult = `${"Finding line with detail.\n".repeat(400)}END-OF-A`;
    respond = (body) => (titleIn(promptOf(body)) === "Research A" ? { content: longResult } : { content: "B done" });

    assert.equal((await runTask(ctx, a)).ok, true);
    assert.equal((await runTask(ctx, b)).ok, true);

    const body = requests.at(-1)!;
    const prompt = promptOf(body);
    assert.ok(prompt.startsWith("Task: Plan B"), "required task text first and intact");
    assert.ok(prompt.includes("What to produce:\nTurn A's facts into a plan."));
    assert.match(prompt, /\[Shortened for this handoff: included the first [\d,]+ of 10,408 characters/);
    assert.ok(!prompt.includes("END-OF-A"), "the cut is real");
    assert.ok(systemOf(body).includes("Operating boundaries"), "boundaries intact");

    const run = lastRun(ctx, { taskId: b });
    assert.equal(run.status, "succeeded");
    assertMatchesRequest(run.budget, body, 2048);
    assert.match(run.budget.budgetNotes ?? "", /Shortened result of “Research A”/);
    assert.ok(run.budget.replyTokenLimit! >= REPLY_FLOORS.task, "content was cut only after the reply reached the task floor");
    assert.equal(run.budget.responseTruncated, false);
    assert.equal(run.inputTokens, 1234, "provider usage still recorded");
    assert.equal(run.outputTokens, 56);
  });

  it("agent task: an oversized request is refused before any AI request, with a clear error", async () => {
    const { ctx, plannerId } = workspace("ws-overflow");
    setWindow("1024");
    const id = addTask(ctx, plannerId, "Huge", "Very detailed requirements. ".repeat(140));

    const outcome = await runTask(ctx, id);
    assert.ok(outcome.ok && outcome.status === "failed", "the task records a failed run");
    assert.equal(requests.length, 0, "nothing was sent to the model");

    const run = lastRun(ctx, { taskId: id });
    assert.equal(run.status, "failed");
    assert.equal(run.errorCode, "context_overflow");
    assert.match(run.errorMessage ?? "", /too large for the model's context window of 1,024 tokens/);
    assert.equal(run.budget.contextWindow, 1024);
    assert.equal(run.budget.replyTokenLimit, null);
    assert.ok((run.budget.estimatedInputTokens ?? 0) > 0);
    assert.match(run.budget.budgetNotes ?? "", /Refused before sending/);
    assert.equal(run.inputTokens, null);

    const task = tasksRepo.findTask(getDb(), ctx.workspaceId, id)!;
    assert.equal(task.status, "failed");
    assert.equal(task.errorCode, "context_overflow");
    assert.match(task.errorMessage ?? "", /context window/);
    assert.equal(task.attempts, 0, "a refused run does not use up an attempt");
    console.log("overflowed task:", JSON.stringify({ status: task.status, attempts: task.attempts, errorCode: task.errorCode, errorMessage: task.errorMessage }));

    // No automatic retry: batches only pick pending or queued tasks, so the failed task is left alone.
    const batch = await runReadyTasks(ctx, {});
    assert.equal(batch.completed + batch.failed, 0);
    assert.equal(requests.length, 0, "still nothing sent");
    assert.equal(tasksRepo.findTask(getDb(), ctx.workspaceId, id)!.status, "failed");

    // A person may still retry (e.g. after raising the window); refused again, it still costs no attempt.
    assert.ok(retryTask(ctx, id).ok);
    const again = await runTask(ctx, id);
    assert.ok(again.ok && again.status === "failed");
    const after = tasksRepo.findTask(getDb(), ctx.workspaceId, id)!;
    assert.equal(after.attempts, 0);
    assert.equal(after.errorCode, "context_overflow");
    assert.equal(requests.length, 0);
  });

  it("agent task: an ordinary failure still uses an attempt (only refusals are given back)", async () => {
    const { ctx, plannerId } = workspace("ws-attempts");
    const id = addTask(ctx, plannerId, "Empty", "Say something.");
    respond = () => ({ content: "   " });
    const outcome = await runTask(ctx, id);
    assert.ok(outcome.ok && outcome.status === "failed");
    const task = tasksRepo.findTask(getDb(), ctx.workspaceId, id)!;
    assert.equal(task.errorCode, "empty_output");
    assert.equal(task.attempts, 1);
  });

  it("agent task: a reply cut off at the length limit is recorded as truncated", async () => {
    const { ctx, plannerId } = workspace("ws-truncated");
    const id = addTask(ctx, plannerId, "Cut", "Write a lot.");
    respond = () => ({ content: "partial", finish: "length" });
    assert.equal((await runTask(ctx, id)).ok, true);
    assert.equal(lastRun(ctx, { taskId: id }).budget.responseTruncated, true);
  });

  it("coordinator proposal and report are budgeted; long results are shortened but task-record notes stay", async () => {
    const { ctx, coordinatorId } = workspace("ws-coord");
    const created = createCoordination(ctx, { title: "Launch", goal: "Prepare the launch", coordinatorAgentId: coordinatorId, projectId: null, objectiveId: null, maxTasks: 3 });
    assert.ok(created.ok);
    const id = created.value.id;
    const long = (title: string) => `${`${title} detail line.\n`.repeat(500)}END-${title}`;
    respond = (body) =>
      body.response_format
        ? {
            content: JSON.stringify({
              summary: "s",
              tasks: [
                { ref: "a", title: "Alpha", description: "Do A", role: "researcher", priority: "medium", depends_on: [] },
                { ref: "b", title: "Beta", description: "Do B", role: "planner", priority: "medium", depends_on: [] },
                { ref: "c", title: "Gamma", description: "Do C", role: "planner", priority: "medium", depends_on: [] },
              ],
            }),
          }
        : promptOf(body).startsWith("Task: ")
          ? { content: long(titleIn(promptOf(body))) }
          : { content: "FINAL REPORT" };

    assert.ok((await proposeTasks(ctx, id)).ok);
    const proposalBody = requests.at(-1)!;
    assert.match(promptOf(proposalBody), /Break the goal into at most 3 tasks/);
    assert.match(systemOf(proposalBody), /must contain at most 3 tasks/);
    const proposalRun = tasksRepo.listRuns(getDb(), ctx.workspaceId, { coordinationId: id }).find((r) => r.purpose === "coordination_plan")!;
    assertMatchesRequest(proposalRun.budget, proposalBody, 4096);

    assert.ok(approveCoordination(ctx, id, true).ok);
    const batch = await runNextBatch(ctx, id);
    assert.ok(batch.ok);
    assert.equal(batch.completed, 3);
    assert.ok((await consolidateReport(ctx, id)).ok);

    const reportBody = requests.at(-1)!;
    const prompt = promptOf(reportBody);
    assert.ok(prompt.startsWith("Shared goal: Prepare the launch"));
    assert.ok(prompt.includes("Completed work (3 tasks):"));
    assert.ok(prompt.includes("All tasks that were not cancelled are complete."), "task-record note kept");
    assert.ok(prompt.includes("Write a consolidated report"), "report rules kept");
    for (const title of ["Alpha", "Beta", "Gamma"]) {
      assert.ok(prompt.includes(`### ${title} (by `), `${title} still listed`);
      assert.ok(!prompt.includes(`END-${title}`), `${title} shortened`);
    }
    assert.ok((prompt.match(/\[Shortened for this handoff/g) ?? []).length === 3, "every cut is marked");
    const reportRun = tasksRepo.listRuns(getDb(), ctx.workspaceId, { coordinationId: id }).find((r) => r.purpose === "coordination_report")!;
    assertMatchesRequest(reportRun.budget, reportBody, 4096);
    assert.match(reportRun.budget.budgetNotes ?? "", /Shortened result of “Alpha”/);
    assert.equal(coordinationsRepo.findCoordination(getDb(), ctx.workspaceId, id)?.report?.startsWith("FINAL REPORT"), true);
  });

  it("coordinator proposal: an oversized request is refused without an AI request", async () => {
    const { ctx, coordinatorId } = workspace("ws-coord-overflow");
    setWindow("1024");
    const created = createCoordination(ctx, { title: "Big", goal: "A very long goal statement. ".repeat(70), coordinatorAgentId: coordinatorId, projectId: null, objectiveId: null, maxTasks: 3 });
    assert.ok(created.ok);
    const result = await proposeTasks(ctx, created.value.id);
    assert.equal(result.ok, false);
    assert.equal(requests.length, 0);
    const run = tasksRepo.listRuns(getDb(), ctx.workspaceId, { coordinationId: created.value.id })[0];
    assert.equal(run.errorCode, "context_overflow");
    assert.match(coordinationsRepo.findCoordination(getDb(), ctx.workspaceId, created.value.id)?.lastError ?? "", /context window/);
  });

  it("Lab chat: older turns are dropped with a note, the latest message is kept whole, and the budget is recorded", async () => {
    const { ctx } = workspace("ws-chat");
    respond = () => ({ content: "First answer" });
    const first = await sendMessage(ctx, null, { content: "Hello", mode: "ask", projectId: null });
    assert.ok(first.ok);
    const conversationId = first.conversationId;

    // A long earlier conversation, written straight to the temporary database and dated an hour
    // back so the per-minute rate limit (which counts user messages) is not involved.
    const db = getDb();
    for (let i = 0; i < 12; i++) {
      for (const role of ["user", "assistant"] as const) {
        conversationsRepo.insertMessage(
          db,
          ctx.workspaceId,
          { conversationId, role, kind: "chat", status: "complete", content: `${role}-${i} ${"x".repeat(2500)}`, authorId: null, provider: null, model: null, inputTokens: null, outputTokens: null, errorCode: null },
          new Date(Date.now() - 3_600_000 + i * 10 + (role === "user" ? 0 : 5)).toISOString(),
        );
      }
    }
    respond = () => ({ content: "Second answer" });
    const latest = `Latest question: ${"what next? ".repeat(30)}`;
    const second = await sendMessage(ctx, conversationId, { content: latest, mode: "ask", projectId: null });
    assert.ok(second.ok);
    assert.equal(second.replyStatus, "complete");

    const body = requests.at(-1)!;
    assert.equal(promptOf(body), latest, "latest message intact");
    assert.match(systemOf(body), /\[Earlier conversation shortened: \d+ older messages were left out/);
    assert.match(systemOf(body), /^You are the intelligence layer of Evolution Engine/);
    assert.ok(!body.messages.some((m) => m.content.startsWith("user-0 ")), "oldest turn dropped");

    const row = lastAssistant(ctx, conversationId);
    assertMatchesRequest(
      {
        estimatedInputTokens: Number(row.estimated_input_tokens),
        contextWindow: Number(row.context_window),
        replyTokenLimit: Number(row.reply_token_limit),
        promptChars: Number(row.prompt_chars),
      },
      body,
      4096,
    );
    assert.match(String(row.budget_notes), /Left out \d+ older conversation messages/);
    assert.equal(Number(row.response_truncated), 0);
    assert.equal(Number(row.input_tokens), 1234, "provider usage still recorded");
  });

  it("Lab chat: an oversized message is refused without an AI request and recorded as context_overflow", async () => {
    const { ctx } = workspace("ws-chat-overflow");
    setWindow("2048");
    const result = await sendMessage(ctx, null, { content: "word ".repeat(1600), mode: "ask", projectId: null });
    assert.ok(result.ok);
    assert.equal(result.replyStatus, "error");
    assert.match(
      result.replyMessage ?? "",
      /^Your message is too long for the current model\. With its 2,048-token context window, a message can be about [\d,]+ characters at most; yours has [\d,]+\. Shorten it or split it into smaller messages\.$/,
    );
    assert.doesNotMatch(result.replyMessage ?? "", /instructions, task and output rules/, "agent wording is not used for Lab");
    assert.equal(requests.length, 0);

    const row = lastAssistant(ctx, result.conversationId);
    assert.equal(String(row.status), "error");
    assert.equal(String(row.error_code), "context_overflow");
    assert.equal(Number(row.context_window), 2048);
    assert.equal(row.reply_token_limit, null);
    assert.ok(Number(row.estimated_input_tokens) > 0);
  });

  it("Lab chat: a reply cut off at the length limit is marked and recorded", async () => {
    const { ctx } = workspace("ws-chat-cut");
    respond = () => ({ content: "partial reply", finish: "length" });
    const result = await sendMessage(ctx, null, { content: "Tell me everything", mode: "ask", projectId: null });
    assert.ok(result.ok);
    const row = lastAssistant(ctx, result.conversationId);
    assert.equal(Number(row.response_truncated), 1);
    assert.match(String(row.content), /shortened because it reached the length limit/);
  });

  it("Lab plan: the plan request is budgeted with the plan reply limit and recorded", async () => {
    const { ctx } = workspace("ws-plan");
    setWindow("8192");
    respond = () => ({
      content: JSON.stringify({
        summary: "A plan",
        objectives: [{ title: "Ship it", description: "Done", priority: "high", deadline: null, tasks: [{ title: "Step", description: "" }] }],
        assumptions: [],
        risks: [],
      }),
    });
    const result = await sendMessage(ctx, null, { content: "Plan the launch", mode: "plan", projectId: null });
    assert.ok(result.ok);
    assert.equal(result.replyStatus, "complete");
    const body = requests.at(-1)!;
    assert.match(systemOf(body), /Respond with ONLY a JSON object/);
    assert.equal(promptOf(body), "Plan the launch");
    const row = lastAssistant(ctx, result.conversationId);
    assert.equal(String(row.kind), "plan");
    assertMatchesRequest(
      {
        estimatedInputTokens: Number(row.estimated_input_tokens),
        contextWindow: Number(row.context_window),
        replyTokenLimit: Number(row.reply_token_limit),
        promptChars: Number(row.prompt_chars),
      },
      body,
      8192,
    );
    assert.equal(body.max_tokens, 4096, "plenty of room: the full plan limit");
    assert.equal(row.budget_notes, null, "nothing was shortened");
  });
});

/* ---------------- migration v5 ---------------- */

describe("migration v5: context-budget diagnostics", () => {
  const BUDGET_COLUMNS = ["estimated_input_tokens", "context_window", "reply_token_limit", "prompt_chars", "budget_notes", "response_truncated"];
  const columns = (db: DatabaseSync, table: string) =>
    (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name);

  it("adds nullable budget columns to agent_runs and messages, keeping existing rows intact (temporary file database)", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "ee-migration-v5-"));
    const file = path.join(dir, "v4.sqlite");
    try {
      let db = new DatabaseSync(file);
      db.exec("PRAGMA foreign_keys = ON;");
      migrate(db, 4);
      assert.equal(Number(db.prepare("PRAGMA user_version").get()?.user_version), 4);
      for (const column of BUDGET_COLUMNS) {
        assert.ok(!columns(db, "agent_runs").includes(column));
        assert.ok(!columns(db, "messages").includes(column));
      }

      const now = "2026-01-02T03:04:05.000Z";
      db.prepare(
        `INSERT INTO agents (id, workspace_id, name, role, status, created_at, updated_at) VALUES ('ag1', 'personal', 'Old agent', 'planner', 'active', ?, ?)`,
      ).run(now, now);
      db.prepare(
        `INSERT INTO agent_runs (id, workspace_id, agent_id, purpose, provider, model, status, output, input_tokens, output_tokens, triggered_by, started_at, finished_at, duration_ms)
         VALUES ('run1', 'personal', 'ag1', 'task', 'local', 'qwen2.5:3b', 'succeeded', 'Old output', 900, 120, 'user:local-user', ?, ?, 4000)`,
      ).run(now, now);
      db.prepare(`INSERT INTO conversations (id, workspace_id, title, created_at, updated_at) VALUES ('cv1', 'personal', 'Old chat', ?, ?)`).run(now, now);
      db.prepare(
        `INSERT INTO messages (id, workspace_id, conversation_id, role, kind, status, content, provider, model, input_tokens, output_tokens, created_at)
         VALUES ('m1', 'personal', 'cv1', 'assistant', 'chat', 'complete', 'Old reply', 'local', 'qwen2.5:3b', 700, 80, ?)`,
      ).run(now);
      const before = {
        run: JSON.stringify(db.prepare("SELECT * FROM agent_runs WHERE id = 'run1'").get()),
        message: JSON.stringify(db.prepare("SELECT * FROM messages WHERE id = 'm1'").get()),
      };
      db.close();

      db = new DatabaseSync(file);
      db.exec("PRAGMA foreign_keys = ON;");
      // Up to v5 exactly: later migrations have their own upgrade tests (tests/migration-v6.test.mts).
      migrate(db, 5);
      assert.equal(Number(db.prepare("PRAGMA user_version").get()?.user_version), 5);
      for (const column of BUDGET_COLUMNS) {
        assert.ok(columns(db, "agent_runs").includes(column), `agent_runs.${column}`);
        assert.ok(columns(db, "messages").includes(column), `messages.${column}`);
      }

      const runAfter = db.prepare("SELECT * FROM agent_runs WHERE id = 'run1'").get()!;
      const messageAfter = db.prepare("SELECT * FROM messages WHERE id = 'm1'").get()!;
      for (const column of BUDGET_COLUMNS) {
        assert.equal(runAfter[column], null);
        assert.equal(messageAfter[column], null);
      }
      const strip = (row: Record<string, unknown>) => JSON.stringify(Object.fromEntries(Object.entries(row).filter(([k]) => !BUDGET_COLUMNS.includes(k))));
      assert.equal(strip(runAfter), before.run, "existing run unchanged");
      assert.equal(strip(messageAfter), before.message, "existing message unchanged");

      const run = tasksRepo.listRuns(db, "personal")[0];
      assert.equal(run.output, "Old output");
      assert.equal(run.inputTokens, 900);
      assert.deepEqual(run.budget, {
        estimatedInputTokens: null,
        contextWindow: null,
        replyTokenLimit: null,
        promptChars: null,
        budgetNotes: null,
        responseTruncated: null,
      });
      const [message] = conversationsRepo.listMessages(db, "personal", "cv1");
      assert.equal(message.content, "Old reply");
      assert.equal(message.inputTokens, 700);

      assert.throws(() => db.prepare("UPDATE agent_runs SET response_truncated = 2 WHERE id = 'run1'").run(), /CHECK/);
      assert.throws(() => db.prepare("UPDATE messages SET response_truncated = 2 WHERE id = 'm1'").run(), /CHECK/);

      migrate(db, 5);
      assert.equal(Number(db.prepare("PRAGMA user_version").get()?.user_version), 5, "running again changes nothing");
      db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("a fresh database migrates straight to the latest version, with the v5 columns", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON;");
    migrate(db);
    assert.equal(Number(db.prepare("PRAGMA user_version").get()?.user_version), LATEST_SCHEMA_VERSION);
    for (const column of BUDGET_COLUMNS) assert.ok(columns(db, "agent_runs").includes(column));
    db.close();
  });
});
