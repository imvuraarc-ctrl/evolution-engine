// The end-to-end test harness: its fake model can never be used by the app,
// its replies are valid for every flow the e2e tests drive, and its config
// refuses to run against anything but a fresh temporary database folder.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { parseCoordinationProposal } from "@/lib/domain/coordination";
import { parsePlan } from "@/lib/domain/plans";
import { FAKE_TEXT, fakeCompletion, fakeReplyText, startFakeModelServer } from "../e2e/support/fake-model.mjs";

const root = path.resolve(import.meta.dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx|mts|mjs|js)$/.test(name) ? [full] : [];
  });
}

describe("e2e fake model: test-only", () => {
  it("is not referenced by any app code (app, components, lib, server)", () => {
    const offenders = ["app", "components", "lib", "server"]
      .flatMap((dir) => sourceFiles(path.join(root, dir)))
      .filter((file) => /fake-model|e2e\//.test(readFileSync(file, "utf8")));
    assert.deepEqual(offenders, []);
  });

  it("the app has no fake provider: only the real adapters exist (local uses openai-compatible)", () => {
    const providers = readdirSync(path.join(root, "server", "ai", "providers")).sort();
    assert.deepEqual(providers, ["anthropic.ts", "gemini.ts", "openai-compatible.ts"]);
    const config = readFileSync(path.join(root, "server", "ai", "config.ts"), "utf8");
    assert.doesNotMatch(config, /fake|e2e/i);
  });

  it("listens on 127.0.0.1 only and answers in the OpenAI-compatible shape", async () => {
    const server = await startFakeModelServer(0);
    try {
      const address = server.address();
      assert.ok(address && typeof address === "object");
      assert.equal(address.address, "127.0.0.1");
      const response = await fetch(`http://127.0.0.1:${address.port}/v1/chat/completions`, {
        method: "POST",
        body: JSON.stringify({ messages: [{ role: "user", content: "Hi" }] }),
      });
      const body = (await response.json()) as { choices: { message: { content: string } }[] };
      assert.equal(body.choices[0].message.content, FAKE_TEXT.chat);
      assert.equal((await fetch(`http://127.0.0.1:${address.port}/other`)).status, 404);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

describe("e2e fake model: replies fit every flow", () => {
  it("a Lab plan request gets a plan the app accepts", () => {
    const parsed = parsePlan(fakeReplyText({ messages: [{ role: "system", content: "Your task now: turn ... into a structured plan proposal." }] }));
    assert.ok(parsed.ok);
    assert.equal(parsed.plan.objectives[0]?.title, FAKE_TEXT.planObjective);
  });

  it("a coordinator plan request gets a proposal the app accepts, with t2 after t1", () => {
    const parsed = parseCoordinationProposal(fakeReplyText({ messages: [{ role: "user", content: "Shared goal: x\n\nAvailable specialist agents:\n- Researcher" }] }), 3);
    assert.ok(parsed.ok);
    assert.deepEqual(parsed.proposal.tasks.map((t) => t.title), FAKE_TEXT.coordinationTasks);
    assert.deepEqual(parsed.proposal.tasks[1]?.dependsOn, ["t1"]);
  });

  it("task, report and chat requests get their fixed texts", () => {
    assert.equal(fakeReplyText({ messages: [{ role: "user", content: "Task: Draft an email\nPriority: high" }] }), "Fake result for Draft an email.");
    assert.equal(fakeReplyText({ messages: [{ role: "user", content: "Write a consolidated report: ..." }] }), FAKE_TEXT.report);
    assert.equal(fakeCompletion({ messages: [] }).choices[0]?.message.content, FAKE_TEXT.chat);
  });
});

describe("e2e config: fresh temporary database only", () => {
  const load = (runDir: string | undefined, n: number) => {
    if (runDir === undefined) delete process.env.E2E_RUN_DIR;
    else process.env.E2E_RUN_DIR = runDir;
    return import(`../playwright.config.ts?case=${n}`);
  };

  it("refuses to start without a run folder, or with one outside the temp folder", async () => {
    const saved = process.env.E2E_RUN_DIR;
    try {
      await assert.rejects(load(undefined, 1), /npm run test:e2e/);
      await assert.rejects(load(path.join(root, ".data"), 2), /npm run test:e2e/);
      await assert.rejects(load(tmpdir(), 3), /npm run test:e2e/);
    } finally {
      if (saved === undefined) delete process.env.E2E_RUN_DIR;
      else process.env.E2E_RUN_DIR = saved;
    }
  });

  it("points the app at the run folder's database, the fake model and 127.0.0.1", async () => {
    const saved = process.env.E2E_RUN_DIR;
    const runDir = path.join(tmpdir(), "ee-e2e-config-check");
    try {
      const config = (await load(runDir, 4)).default as {
        webServer: { command: string; env?: Record<string, string>; reuseExistingServer: boolean }[];
      };
      const app = config.webServer.find((server) => server.command.includes("next"));
      assert.ok(app?.env);
      assert.equal(app.env.EVOLUTION_ENGINE_DB_PATH, path.join(runDir, "e2e.sqlite"));
      assert.equal(app.env.EVOLUTION_AI_PROVIDER, "local");
      assert.match(app.env.LOCAL_AI_BASE_URL, /^http:\/\/127\.0\.0\.1:3124\/v1$/);
      assert.match(app.command, /--hostname 127\.0\.0\.1 --port 3123/);
      for (const server of config.webServer) assert.equal(server.reuseExistingServer, false);
    } finally {
      if (saved === undefined) delete process.env.E2E_RUN_DIR;
      else process.env.E2E_RUN_DIR = saved;
    }
  });
});
