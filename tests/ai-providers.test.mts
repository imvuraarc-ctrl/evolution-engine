/**
 * Provider request-format tests. `fetch` is replaced with a recorder, so no
 * network request is ever made and no API key is needed: the "keys" below are
 * dummy strings. Run with `npm test`.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { getProviderFor } from "@/server/ai";
import { LOCAL_TIMEOUT_LIMITS, parseLocalTimeout } from "@/server/ai/config";
import type { AIProvider, GenerateRequest } from "@/server/ai";
import { COORDINATION_LIMITS, parseCoordinationProposal } from "@/lib/domain/coordination";

type Call = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

const realFetch = globalThis.fetch;
const savedEnv = { ...process.env };
let calls: Call[] = [];

const ENV_KEYS = [
  "EVOLUTION_AI_PROVIDER",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_MODEL",
  "OPENAI_API_KEY",
  "OPENAI_MODEL",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
  "LOCAL_AI_BASE_URL",
  "LOCAL_AI_MODEL",
  "LOCAL_AI_API_KEY",
  "LOCAL_AI_THINKING", "LOCAL_AI_TIMEOUT_MS",
];

const responses: Record<string, unknown> = {
  openaiLike: {
    model: "m",
    choices: [{ index: 0, message: { role: "assistant", content: "ok" }, finish_reason: "stop" }],
    usage: { prompt_tokens: 3, completion_tokens: 1 },
  },
  anthropic: { model: "m", content: [{ type: "text", text: "ok" }], usage: { input_tokens: 3, output_tokens: 1 }, stop_reason: "end_turn" },
  gemini: { candidates: [{ content: { parts: [{ text: "ok" }] }, finishReason: "STOP" }], usageMetadata: {} },
};

/** Records each request; responds after `delayMs` unless the request's signal aborts first. */
function mockFetch(responseFor: (url: string) => unknown, delayMs = 0) {
  globalThis.fetch = ((input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({
      url,
      headers: init.headers as Record<string, string>,
      body: JSON.parse(String(init.body)) as Record<string, unknown>,
    });
    return new Promise<Response>((resolve, reject) => {
      const timer = setTimeout(() => resolve(new Response(JSON.stringify(responseFor(url)), { status: 200 })), delayMs);
      init.signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(init.signal!.reason);
      });
    });
  }) as typeof fetch;
}

function configure(env: Record<string, string>) {
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, env);
}

function providerFor(id: Parameters<typeof getProviderFor>[0], model: string | null = null): AIProvider {
  const result = getProviderFor(id, model);
  assert.ok(result.ok, result.ok ? "" : result.reason);
  return result.provider;
}

const request = (extra: Partial<GenerateRequest> = {}): GenerateRequest => ({
  system: "system prompt",
  messages: [{ role: "user", content: "hello" }],
  maxOutputTokens: 321,
  ...extra,
});

const LOCAL_ENV = {
  EVOLUTION_AI_PROVIDER: "local",
  LOCAL_AI_BASE_URL: "http://127.0.0.1:11434/v1",
  LOCAL_AI_MODEL: "qwen2.5:3b",
};
// AI stays opted in via the local selection; cloud providers are pinned per request.
const CLOUD_ENV = {
  ...LOCAL_ENV,
  ANTHROPIC_API_KEY: "dummy-anthropic",
  OPENAI_API_KEY: "dummy-openai",
  OPENAI_MODEL: "gpt-test",
  GEMINI_API_KEY: "dummy-gemini",
  GEMINI_MODEL: "gemini-test",
};

beforeEach(() => {
  calls = [];
});
afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...savedEnv };
});

describe("local provider (Ollama-compatible)", () => {
  it("caps output with max_tokens, not max_completion_tokens", async () => {
    configure(LOCAL_ENV);
    mockFetch(() => responses.openaiLike);
    await providerFor(null).generate(request());
    const [call] = calls;
    assert.equal(call.url, "http://127.0.0.1:11434/v1/chat/completions");
    assert.equal(call.body.max_tokens, 321);
    assert.equal("max_completion_tokens" in call.body, false);
    assert.equal(call.body.model, "qwen2.5:3b");
  });

  it("sends no authorization header without a key, and a bearer header with one", async () => {
    configure(LOCAL_ENV);
    mockFetch(() => responses.openaiLike);
    await providerFor(null).generate(request());
    assert.equal("authorization" in calls[0].headers, false);

    configure({ ...LOCAL_ENV, LOCAL_AI_API_KEY: "dummy-local" });
    await providerFor(null).generate(request());
    assert.equal(calls[1].headers.authorization, "Bearer dummy-local");
  });

  it("requests JSON mode only when the caller asks for JSON", async () => {
    configure(LOCAL_ENV);
    mockFetch(() => responses.openaiLike);
    const provider = providerFor(null);
    await provider.generate(request({ responseFormat: "json" }));
    await provider.generate(request());
    assert.deepEqual(calls[0].body.response_format, { type: "json_object" });
    assert.equal("response_format" in calls[1].body, false);
  });

  it("asks for the exact structure when the caller gives a JSON schema (structured outputs)", async () => {
    configure(LOCAL_ENV);
    mockFetch(() => responses.openaiLike);
    const schema = { type: "object", properties: { cards: { type: "array" } }, required: ["cards"] };
    await providerFor(null).generate(request({ responseFormat: { name: "engine_reply", schema } }));
    assert.deepEqual(calls[0].body.response_format, { type: "json_schema", json_schema: { name: "engine_reply", strict: true, schema } });
  });

  it("asks a thinking model to answer directly only when LOCAL_AI_THINKING is off", async () => {
    mockFetch(() => responses.openaiLike);
    configure({ ...LOCAL_ENV, LOCAL_AI_THINKING: "off" });
    await providerFor(null).generate(request());
    configure(LOCAL_ENV);
    await providerFor(null).generate(request());
    assert.equal(calls[0].body.reasoning_effort, "none");
    assert.equal("reasoning_effort" in calls[1].body, false, "other models are asked as before");
  });

  it("times out at LOCAL_AI_TIMEOUT_MS", async () => {
    configure({ ...LOCAL_ENV, LOCAL_AI_TIMEOUT_MS: "1000" });
    mockFetch(() => responses.openaiLike, 5_000);
    const started = Date.now();
    await assert.rejects(providerFor(null).generate(request()), (error: unknown) => {
      assert.equal((error as { code?: string }).code, "timeout");
      return true;
    });
    const elapsed = Date.now() - started;
    assert.ok(elapsed >= 900 && elapsed < 3_000, `timed out after ${elapsed} ms`);
  });
});

describe("LOCAL_AI_TIMEOUT_MS parsing", () => {
  it("defaults when unset and accepts whole milliseconds within bounds", () => {
    assert.deepEqual(parseLocalTimeout(null), { ok: true, timeoutMs: null });
    assert.deepEqual(parseLocalTimeout("300000"), { ok: true, timeoutMs: 300_000 });
    assert.deepEqual(parseLocalTimeout(String(LOCAL_TIMEOUT_LIMITS.min)), { ok: true, timeoutMs: 1_000 });
    assert.deepEqual(parseLocalTimeout(String(LOCAL_TIMEOUT_LIMITS.max)), { ok: true, timeoutMs: 600_000 });
  });

  it("rejects malformed or out-of-range values instead of ignoring them", () => {
    for (const raw of ["abc", "0", "999", "600001", "-5", "1.5", "3e5", " "]) {
      assert.deepEqual(parseLocalTimeout(raw), { ok: false }, raw);
    }
  });

  it("marks the local provider as not configured when the value is invalid", () => {
    configure({ ...LOCAL_ENV, LOCAL_AI_TIMEOUT_MS: "five minutes" });
    const result = getProviderFor(null, null);
    assert.equal(result.ok, false);
  });
});

describe("cloud providers are unchanged", () => {
  it("OpenAI keeps max_completion_tokens and never sends response_format", async () => {
    configure(CLOUD_ENV);
    mockFetch(() => responses.openaiLike);
    await providerFor("openai").generate(request({ responseFormat: "json" }));
    const [call] = calls;
    assert.equal(call.url, "https://api.openai.com/v1/chat/completions");
    assert.equal(call.body.max_completion_tokens, 321);
    assert.equal("max_tokens" in call.body, false);
    assert.equal("response_format" in call.body, false);
    assert.equal(call.headers.authorization, "Bearer dummy-openai");
  });

  it("OpenAI ignores a JSON schema too: cloud adapters are unchanged", async () => {
    configure(CLOUD_ENV);
    mockFetch(() => responses.openaiLike);
    await providerFor("openai").generate(request({ responseFormat: { name: "engine_reply", schema: { type: "object" } } }));
    assert.equal("response_format" in calls[0].body, false);
  });

  it("Anthropic keeps its Messages format and ignores the JSON hint", async () => {
    configure(CLOUD_ENV);
    mockFetch(() => responses.anthropic);
    await providerFor("anthropic").generate(request({ responseFormat: "json" }));
    const [call] = calls;
    assert.equal(call.url, "https://api.anthropic.com/v1/messages");
    assert.deepEqual(Object.keys(call.body).sort(), ["max_tokens", "messages", "model", "system"]);
    assert.equal(call.body.max_tokens, 321);
    assert.equal(call.headers["x-api-key"], "dummy-anthropic");
  });

  it("Gemini keeps generationConfig.maxOutputTokens and ignores the JSON hint", async () => {
    configure(CLOUD_ENV);
    mockFetch(() => responses.gemini);
    await providerFor("gemini").generate(request({ responseFormat: "json" }));
    const [call] = calls;
    assert.match(call.url, /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-test:generateContent$/);
    assert.deepEqual(call.body.generationConfig, { maxOutputTokens: 321 });
    assert.deepEqual(Object.keys(call.body).sort(), ["contents", "generationConfig", "systemInstruction"]);
    assert.equal(call.headers["x-goog-api-key"], "dummy-gemini");
  });

  it("cloud requests ignore LOCAL_AI_TIMEOUT_MS", async () => {
    configure({ ...CLOUD_ENV, LOCAL_AI_TIMEOUT_MS: "1000" });
    mockFetch(() => responses.openaiLike, 1_500);
    const result = await providerFor("openai").generate(request());
    assert.equal(result.text, "ok");
  });
});

describe("coordinator proposals are still validated", () => {
  const task = (ref: string, extra: Record<string, unknown> = {}) => ({
    ref,
    title: `Task ${ref}`,
    description: "Write it",
    role: "planner",
    priority: "medium",
    depends_on: [],
    ...extra,
  });

  it("rejects syntactically valid JSON that is not a usable plan", () => {
    for (const raw of ["{}", '{"tasks": []}', '{"tasks": [{"title": "no description"}]}', "[1, 2]", '"just a string"']) {
      assert.equal(parseCoordinationProposal(raw).ok, false, raw);
    }
  });

  it("rejects prose and empty output", () => {
    assert.equal(parseCoordinationProposal("I think you should do several things.").ok, false);
    assert.equal(parseCoordinationProposal("").ok, false);
  });

  it("accepts a valid plan", () => {
    const parsed = parseCoordinationProposal(JSON.stringify({ summary: "s", tasks: [task("t1"), task("t2", { depends_on: ["t1"] })] }));
    assert.ok(parsed.ok);
    assert.equal(parsed.proposal.tasks.length, 2);
    assert.deepEqual(parsed.proposal.tasks[1].dependsOn, ["t1"]);
  });

  it("rejects plans over the task cap, drops forward dependencies and refuses non-specialist roles", () => {
    const over = Array.from({ length: 12 }, (_, i) => task(`t${i + 1}`));
    assert.equal(parseCoordinationProposal(JSON.stringify({ tasks: over })).ok, false);

    const tasks = Array.from({ length: COORDINATION_LIMITS.maxTasks }, (_, i) => task(`t${i + 1}`));
    tasks[0] = task("t1", { depends_on: ["t2"], role: "coordinator" });
    const parsed = parseCoordinationProposal(JSON.stringify({ tasks }));
    assert.ok(parsed.ok);
    assert.equal(parsed.proposal.tasks.length, COORDINATION_LIMITS.maxTasks);
    assert.deepEqual(parsed.proposal.tasks[0].dependsOn, []);
    assert.equal(parsed.proposal.tasks[0].role, "planner");
    assert.ok(parsed.notes.length >= 2);
  });
});
