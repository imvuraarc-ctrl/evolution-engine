// The roadmap the app shows (lib/navigation.ts) matches the README's table, and carries the owner's
// approved changes of 2026-12-13 (docs/social/roadmap-proposal-2026-12-13.md).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { CURRENT_PHASE, roadmapPhases } from "@/lib/navigation";

const root = path.resolve(import.meta.dirname, "..");
const phase = (id: number) => roadmapPhases.find((p) => p.id === id)!;

describe("the roadmap", () => {
  it("shows the approved changes: browser sign-up, text-only routes, executable routes later, the carpet", () => {
    assert.equal(CURRENT_PHASE, 4, "the current phase does not move");
    assert.equal(roadmapPhases.length, 14);
    assert.match(phase(5).summary, /browser sign-up and a Room for people with no engine installed/);
    assert.match(phase(6).summary, /text-only routes/);
    assert.match(phase(6).summary, /Take this route/);
    assert.equal(phase(7).name, "Sandboxed execution");
    assert.equal(phase(8).name, "Social: Executable routes & Waystations");
    assert.match(phase(8).summary, /run in the sandbox/);
    assert.match(phase(11).summary, /hosted carpet as a paid tier/);
  });

  it("the README's table is the same list, in the same order", () => {
    const readme = readFileSync(path.join(root, "README.md"), "utf8");
    const rows = [...readme.matchAll(/^\| (\d+) \| ([^|]+) \| ([^|]+) \| [^|]+ \|$/gm)].map((m) => ({ id: Number(m[1]), name: m[2].trim(), summary: m[3].trim() }));
    assert.deepEqual(rows, roadmapPhases.map(({ id, name, summary }) => ({ id, name, summary })));
  });

  it("the proposal says it was approved", () => {
    const proposal = readFileSync(path.join(root, "docs", "social", "roadmap-proposal-2026-12-13.md"), "utf8");
    assert.match(proposal, /^# .*\n\nApproved by the owner on 2026-12-13\./);
  });
});
