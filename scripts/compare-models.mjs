// Tries stronger local models on the engine's quality posts (npm run compare:models).
//
// For each model: downloads it with Ollama if needed, checks that it gives a real JSON answer, then runs
// its quality sets through scripts/eval-engine.mts (a temporary database, never the main one). A model
// that fails is noted and the next one still runs. It changes no settings: the app keeps its own model.
// Results: .e2e-artifacts/engine-quality/, with a summary in compare-latest.json. Grading is done by reading.
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, statfsSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** needGb: the download plus 1 GB of room, so a download never fills the disk. */
const MODELS = [
  { model: "qwen3.5:4b", needGb: 5, thinks: true, sets: ["steps", "unseen"] },
  // The app's own model, measured the same way.
  { model: "qwen2.5:3b", needGb: 3, thinks: false, sets: ["steps", "unseen"] },
];
const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, ".e2e-artifacts", "engine-quality");
const base = process.env.LOCAL_AI_BASE_URL || "http://127.0.0.1:11434/v1";
const gb = (bytes) => Math.round((bytes / 1024 ** 3) * 10) / 10;
mkdirSync(outDir, { recursive: true });

const summary = { startedAt: new Date().toISOString(), totalGb: gb(os.totalmem()), models: [] };
const save = () => writeFileSync(path.join(outDir, "compare-latest.json"), JSON.stringify(summary, null, 2));

/** One small request in the engine's own style: a schema, a short limit and no thinking. */
async function probe(model, thinks) {
  const started = Date.now();
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal: AbortSignal.timeout(300_000),
    body: JSON.stringify({
      model,
      max_tokens: 100,
      ...(thinks ? { reasoning_effort: "none" } : {}),
      messages: [{ role: "user", content: "Which color is a ripe banana? Reply with JSON." }],
      response_format: { type: "json_schema", json_schema: { name: "probe", strict: true, schema: { type: "object", properties: { color: { type: "string" } }, required: ["color"], additionalProperties: false } } },
    }),
  });
  if (!response.ok) throw new Error(`Ollama answered ${response.status}`);
  const content = (await response.json()).choices?.[0]?.message?.content ?? "";
  if (typeof JSON.parse(content).color !== "string") throw new Error("the reply had the wrong structure");
  return Math.round((Date.now() - started) / 1000);
}

/** Free space where Ollama keeps its models. */
function freeDiskGb() {
  const disk = statfsSync(process.env.OLLAMA_MODELS || os.homedir());
  return gb(disk.bavail * disk.bsize);
}

for (const { model, needGb, thinks, sets } of MODELS) {
  const entry = { model, status: "failed", problem: null, freeGbBefore: null, freeGbLoaded: null, probeSeconds: null, files: [], minutes: null };
  summary.models.push(entry);
  const started = Date.now();
  try {
    console.log(`\n=== ${model}: downloading if needed ===`);
    const installed = spawnSync("ollama", ["show", model], { stdio: "ignore" }).status === 0;
    const free = freeDiskGb();
    if (!installed && free < needGb) throw new Error(`the disk has ${free} GB free and this needs ${needGb} GB`);
    const pulled = spawnSync("ollama", ["pull", model], { stdio: "inherit" });
    if (pulled.error || pulled.status !== 0) throw new Error("the download did not finish");
    entry.freeGbBefore = gb(os.freemem());
    entry.probeSeconds = await probe(model, thinks);
    entry.freeGbLoaded = gb(os.freemem());
    for (const set of sets) {
      console.log(`\n=== ${model}: ${set} posts ===`);
      const before = new Set(readdirSync(outDir));
      const run = spawnSync(process.execPath, ["--import", "./tests/support/register.mjs", "scripts/eval-engine.mts", "--set", set], {
        cwd: root,
        stdio: "inherit",
        env: { ...process.env, LOCAL_AI_BASE_URL: base, LOCAL_AI_MODEL: model, LOCAL_AI_THINKING: thinks ? "off" : "", LOCAL_AI_CONTEXT_TOKENS: "8192", LOCAL_AI_TIMEOUT_MS: "600000" },
      });
      const made = readdirSync(outDir).filter((f) => !before.has(f) && JSON.parse(readFileSync(path.join(outDir, f), "utf8")).model === model);
      entry.files.push(...made);
      if (run.status !== 0 || made.length !== 1) throw new Error(`the ${set} posts did not finish`);
    }
    entry.status = "finished";
  } catch (error) {
    entry.problem = error instanceof Error ? error.message : String(error);
    console.log(`\n${model} could not be measured: ${entry.problem}`);
  }
  entry.minutes = Math.round((Date.now() - started) / 6_000) / 10;
  spawnSync("ollama", ["stop", model], { stdio: "ignore" }); // frees its memory before the next model
  save();
}

console.log("\n=== ALL DONE ===");
for (const m of summary.models) console.log(`${m.model}: ${m.status}${m.problem ? ` (${m.problem})` : ""}, ${m.minutes} min`);
console.log("The results are saved. Tell Claude: done");
