// What the engine learns from (lib/domain/engine-learning.ts): pure rules.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { learningLines, sameStep, suggestsFirst, type Lesson } from "@/lib/domain/engine-learning";

const lesson = (verdict: Lesson["verdict"], text: string, at: string, extra: Partial<Lesson> = {}): Lesson => ({ id: text + at, verdict, reason: null, text, title: text, at, ...extra });

describe("what the engine learns", () => {
  it("knows the same step in other small words, and keeps different steps apart", () => {
    assert.ok(sameStep("Call the supplier", "call supplier"));
    assert.ok(sameStep("Repot the seedlings", "Repot your seedlings"));
    assert.equal(sameStep("Water the tomatoes", "Shade the tomatoes"), false);
    assert.equal(sameStep("Email Sam about the lease", "Email Ana about the lease"), false);
    assert.equal(sameStep("The", "Of"), false, "only small words: compared as written");
  });

  it("splits what worked from what was not wanted, newest first", () => {
    const { worked, unwanted } = learningLines([
      lesson("finished", "Call the bakery", "2026-12-01"),
      lesson("helped", "Batch the photos", "2026-12-03"),
      lesson("not_helpful", "Try a podcast", "2026-12-02", { reason: "timing" }),
      lesson("undone", "Clean the shed", "2026-12-04"),
    ]);
    assert.deepEqual(worked, ["They said yes to: “Batch the photos”", "They finished: “Call the bakery”"]);
    assert.deepEqual(unwanted, ["They took back: “Clean the shed”", "Not helpful (bad timing): “Try a podcast”"]);
  });

  it("a yes that was taken back later is not counted as something that worked", () => {
    const yes = lesson("helped", "A card about the shed", "2026-12-01", { title: "Clean the shed" });
    assert.deepEqual(learningLines([yes, lesson("undone", "Clean the shed", "2026-12-02")]).worked, []);
    assert.equal(learningLines([yes, lesson("undone", "Clean the shed", "2026-11-30")]).worked.length, 1, "said yes after taking it back");
  });

  it("suggests first after three taken back in a row, until one goes well", () => {
    const bad = (at: string) => ({ good: false, at });
    assert.equal(suggestsFirst([bad("1"), bad("2")]), false);
    assert.equal(suggestsFirst([bad("1"), bad("2"), bad("3")]), true);
    assert.equal(suggestsFirst([bad("1"), bad("2"), bad("3"), { good: true, at: "4" }]), false);
  });
});
