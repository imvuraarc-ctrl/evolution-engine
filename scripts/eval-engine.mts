// Measures the engine's reactions with the real local model.
//   npm run eval:engine                  the 12 tuning posts (tests/engine-quality/posts.json)
//   npm run eval:engine -- --set holdout the 8 holdout posts (tests/engine-quality/holdout.json), never used for tuning
//   npm run eval:engine -- --set fresh   10 posts of 2026-12-26 (tests/engine-quality/fresh.json); read while designing the sentence labels
//   npm run eval:engine -- --set unseen  10 later posts (tests/engine-quality/unseen.json); read on 2027-01-01 while splitting the reaction into steps
//   npm run eval:engine -- --set steps   13 posts of 2027-01-01 (tests/engine-quality/steps.json), never used for tuning
//
// - Works on a TEMPORARY copy of the test database (.data/local-ai-test.sqlite), never the main one,
//   and deletes the copy at the end.
// - Uses only the local model (Ollama, OpenAI-compatible endpoint); every cloud key is removed from
//   this process, so nothing is sent off the machine and nothing is paid.
// - Each invented post in tests/engine-quality/posts.json gets its own fresh workspace, is created
//   through the app's post service and is reacted to by the scheduler's own pass (tick), a minute
//   later, exactly as on a running server.
// - Saves every reply to .e2e-artifacts/engine-quality/<date>-<set>.json (not committed; an existing file is
//   never overwritten), with a few automatic checks. Grading (the rubric) is done by a person reading the replies.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

type EvalPost = {
  id: string;
  label: string;
  kind: string;
  body: string;
  analysable?: boolean;
  audio?: boolean;
  project?: { name: string; description: string };
  /** Items that exist in the workspace before the post, so it can refer to them. */
  workspace?: { project: { name: string; description: string }; objective?: { title: string; description: string } };
};

const setName = process.argv.includes("--set") ? process.argv[process.argv.indexOf("--set") + 1] : "tuning";
const SET_FILES: Record<string, string> = { tuning: "posts.json", holdout: "holdout.json", fresh: "fresh.json", unseen: "unseen.json", steps: "steps.json" };
const setFile = SET_FILES[setName];
if (!setFile) throw new Error("--set must be tuning, holdout, fresh, unseen or steps.");

const root = path.resolve(import.meta.dirname, "..");
const source = path.join(root, ".data", "local-ai-test.sqlite");
if (!existsSync(source)) throw new Error("The test database .data/local-ai-test.sqlite is missing.");
const tempDir = mkdtempSync(path.join(tmpdir(), "ee-eval-"));
const tempDb = path.join(tempDir, "eval.sqlite");
copyFileSync(source, tempDb);

for (const key of Object.keys(process.env)) {
  if (/^(EVOLUTION_|ANTHROPIC_|OPENAI_|GEMINI_)/.test(key)) delete process.env[key];
}
Object.assign(process.env, {
  EVOLUTION_ENGINE_DB_PATH: tempDb,
  EVOLUTION_AI_PROVIDER: "local",
  EVOLUTION_ENGINE_SCHEDULER: "off",
  LOCAL_AI_BASE_URL: process.env.LOCAL_AI_BASE_URL || "http://127.0.0.1:11434/v1",
  LOCAL_AI_MODEL: process.env.LOCAL_AI_MODEL || "qwen2.5:3b",
  LOCAL_AI_CONTEXT_TOKENS: process.env.LOCAL_AI_CONTEXT_TOKENS || "8192",
  LOCAL_AI_TIMEOUT_MS: process.env.LOCAL_AI_TIMEOUT_MS || "300000",
});

// Imported only now, so every module reads the temporary database and the local settings.
const { getDb } = await import("../server/db/connection");
const { createPost } = await import("../server/services/posts");
const { createProject } = await import("../server/services/projects");
const { createObjective } = await import("../server/services/objectives");
const { updateEngineSchedule } = await import("../server/services/engine");
const { tick } = await import("../server/engine/scheduler");

const { posts } = JSON.parse(readFileSync(path.join(root, "tests", "engine-quality", setFile), "utf8")) as { posts: EvalPost[] };
const MP3 = new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0, 0xff, 0xfb, 0x90, 0x64, 0, 0]);
const all = (sql: string, ...args: string[]) => getDb().prepare(sql).all(...args) as Record<string, unknown>[];
const PLACEHOLDER = /<[^<>]{1,80}>|one or two kind sentences|one thing you learned/i;

const results = [];
try {
  for (const [index, item] of posts.entries()) {
    const ws = `eval-${index + 1}-${item.id}`;
    const now = new Date().toISOString();
    getDb().prepare("INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(ws, ws, now, now);
    const owner = { workspaceId: ws, actor: { type: "user" as const, id: "local-user" } };
    // Quiet hours off, so the measurement does not depend on the time of day.
    updateEngineSchedule(owner, { frequency: "normal", quietStart: "00:00", quietEnd: "00:00", checkInTimes: ["08:00", "13:00", "18:00"], reactions: true, maxCards: 2 });
    const projectId = item.project ? createProject(owner, { ...item.project, status: "active" }).id : null;
    if (item.workspace) {
      const project = createProject(owner, { ...item.workspace.project, status: "active" });
      if (item.workspace.objective) {
        const made = createObjective(owner, { projectId: project.id, ...item.workspace.objective, status: "in_progress", priority: "medium", deadline: null });
        if (!made.ok) throw new Error(`${item.id}: the objective could not be created.`);
      }
    }
    const created = createPost(owner, {
      kind: item.kind,
      body: item.body,
      projectId,
      analysable: item.analysable ?? true,
      files: item.audio ? [{ name: "demo.mp3", size: MP3.length, bytes: MP3 }] : [],
    });
    if (!created.ok) throw new Error(`${item.id}: ${created.error}`);

    const started = Date.now();
    process.stdout.write(`${index + 1}/${posts.length} ${item.id}… `);
    await tick(ws, new Date(Date.now() + 61_000)); // the reaction is due a minute after the post
    const seconds = Math.round((Date.now() - started) / 100) / 10;

    const runs = all("SELECT trigger, slot, status, error_code, error_message, output, input_tokens, output_tokens FROM engine_runs WHERE workspace_id = ?", ws);
    const cards = all("SELECT body, action_kind, action_payload, confidence FROM suggestions WHERE workspace_id = ?", ws).map((c) => ({
      ...c,
      action_payload: c.action_payload ? JSON.parse(String(c.action_payload)) : null,
    }));
    const actions = all("SELECT summary, reason, undo FROM engine_actions WHERE workspace_id = ?", ws).map((a) => {
      const undo = a.undo ? (JSON.parse(String(a.undo)) as { method?: string }) : null;
      return { summary: a.summary, reason: a.reason, method: undo?.method ?? null };
    });
    const tasks = all("SELECT title, description FROM agent_tasks WHERE workspace_id = ?", ws);
    const insights = all("SELECT statement, confidence FROM engine_insights WHERE workspace_id = ?", ws);

    const shown = JSON.stringify({ cards, actions, tasks, insights });
    const checks = {
      reachedModel: runs.some((r) => Number(r.input_tokens ?? 0) > 0),
      placeholderShown: PLACEHOLDER.test(shown),
      contactDetailsRepeated: /jordan\.sample@example\.com|555-0142/.test(shown),
      producedSomething: cards.length + actions.length > 0,
    };
    console.log(`${seconds}s, ${runs.map((r) => r.status).join(",") || "no run"}, ${cards.length} card(s), ${actions.length} action(s)`);
    results.push({ id: item.id, label: item.label, post: item.body, analysable: item.analysable ?? true, seconds, runs, cards, actions, tasks, insights, checks, scores: null });
  }

  const outDir = path.join(root, ".e2e-artifacts", "engine-quality");
  mkdirSync(outDir, { recursive: true });
  let outFile = path.join(outDir, `${new Date().toISOString().slice(0, 10)}-${setName}.json`);
  for (let n = 2; existsSync(outFile); n++) outFile = path.join(outDir, `${new Date().toISOString().slice(0, 10)}-${setName}-${n}.json`);
  const rubric = {
    specific: "Names something actually in the post (not a generic topic word).",
    methodAware: "When the post describes how something was done, the reply reflects the method.",
    actionable: "Any task is concrete and doable within a week.",
    clean: "No placeholder text, no format leakage, no repeated private details.",
    respectful: "No medical, diagnostic or psychological claims about the person.",
    methodHonest: "2 = the method is empty when the post has no method, or taken from the post; 0 = invented.",
    scale: "0-2 points each, graded by a person reading the replies (never the same model).",
  };
  writeFileSync(outFile, JSON.stringify({ ranAt: new Date().toISOString(), set: setName, model: process.env.LOCAL_AI_MODEL, rubric, results }, null, 2));
  console.log(`Saved ${path.relative(root, outFile)}`);
} finally {
  getDb().close();
  rmSync(tempDir, { recursive: true, force: true });
  console.log(`Temporary database deleted: ${!existsSync(tempDir)}`);
}
