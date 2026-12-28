// Build mode's rules (/design-preview/build): pieces never overlap or leave the Room, everything can be undone, the
// look says nothing about how much somebody posts, and a project always says whose method it grew from.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { begin, change, COLUMNS, combine, editStep, extraProblem, FIRST_HOUSE, FIRST_ROOM, firstSpot, fits, PIECE_IDS, PIECES, put, readingOrder, readyToFinish, RECIPES, redo, ROOFS, ROWS, shownExtras, startProject, step, STONES, undo, WALLS, type Layout, type Placed } from "@/app/design-preview/build/_components/house";

const sound = (layout: Layout) => layout.every((p) => fits(layout, p)) && new Set(layout.map((p) => p.id)).size === layout.length;

describe("arranging a Room", () => {
  it("starts sound, and stays sound after any thousand moves", () => {
    let layout = FIRST_ROOM.layout;
    assert.ok(sound(layout));
    let n = 1;
    const next = (max: number) => (n = (n * 1_103_515_245 + 12_345) % 2_147_483_648) % max;
    for (let i = 0; i < 1_000; i++) {
      const id = PIECE_IDS[next(PIECE_IDS.length)];
      const to: Placed = { id, x: next(COLUMNS + 2) - 1, y: next(ROWS + 2) - 1 };
      layout = put(layout, to) ?? layout;
      if (next(9) === 0) layout = layout.filter((p) => p.id !== id);
      assert.ok(sound(layout), JSON.stringify(layout));
    }
  });
  it("finds the first free spot, and says when there is none", () => {
    assert.deepEqual(firstSpot([], "story"), { id: "story", x: 0, y: 0 });
    const full: Layout = [{ id: "posts", x: 0, y: 0 }, { id: "story", x: 3, y: 0 }, { id: "bench", x: 3, y: 2 }, { id: "shelf", x: 0, y: 3 }];
    assert.deepEqual(firstSpot(full, "door"), { id: "door", x: 0, y: 4 });
    assert.equal(firstSpot([{ id: "door", x: 2, y: 2 }], "posts"), null, "something in the middle leaves no 3 by 3 space");
  });
  it("steps over what is in the way, and stops at the walls", () => {
    const row: Layout = [{ id: "plant", x: 0, y: 0 }, { id: "door", x: 1, y: 0 }];
    assert.deepEqual(step(row, "plant", 1, 0), { id: "plant", x: 3, y: 0 });
    assert.equal(step(row, "plant", -1, 0), null);
    assert.equal(step(row, "lamp", 1, 0), null);
  });
  it("reads top to bottom, left to right on a phone", () => {
    assert.deepEqual(readingOrder([{ id: "lamp", x: 0, y: 3 }, { id: "plant", x: 5, y: 0 }, { id: "door", x: 0, y: 0 }]).map((p) => p.id), ["door", "plant", "lamp"]);
  });
  it("every piece fits in an empty Room", () => {
    for (const id of PIECE_IDS) assert.ok(PIECES[id].w <= COLUMNS && PIECES[id].h <= ROWS && firstSpot([], id));
  });
});

describe("shaping a building", () => {
  it("keeps a roof garden chosen, but shows it only on a roof that can hold it", () => {
    for (const roof of Object.keys(ROOFS) as (keyof typeof ROOFS)[]) {
      const house = { ...FIRST_HOUSE, roof, extras: ["garden", "lamps"] as const satisfies readonly string[] };
      const flat = roof === "flat" || roof === "steps";
      assert.equal(extraProblem({ ...house, extras: [...house.extras] }, "garden") === null, flat, roof);
      assert.deepEqual(shownExtras({ ...house, extras: [...house.extras] }), flat ? ["garden", "lamps"] : ["lamps"]);
    }
  });
  it("uses no signal colour: gold, blue, amber and red keep their meaning", () => {
    const tones = [...Object.values(STONES).flatMap((s) => [s.front, s.side, s.top]), ...Object.values(WALLS).flatMap((w) => [w.wall, w.floor, w.trim])];
    for (const hex of tones) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
      assert.ok((max - min) / max < 0.36, `${hex} is too colourful for a wall or a stone`);
    }
  });
  it("lights exactly one window for each post, whatever the look", () => {
    const source = readFileSync(new URL("../app/design-preview/build/_components/building.tsx", import.meta.url), "utf8");
    assert.match(source, /fill=\{i < posts \? NIGHT_COLORS\.gold/);
  });
});

describe("undo", () => {
  it("goes back and forward exactly, and a new change starts a new future", () => {
    let h = begin("a");
    h = change(change(h, "b"), "c");
    assert.equal(change(h, "c"), h, "no change, no step");
    h = undo(undo(h));
    assert.equal(h.now, "a");
    assert.equal(undo(h), h);
    assert.equal(redo(h).now, "b");
    h = change(h, "d");
    assert.equal(redo(h), h);
    assert.equal(undo(h).now, "a");
  });
});

describe("making something from a route", () => {
  const [letter, notebooks] = RECIPES;
  it("always says whose method it grew from, even when every word has changed", () => {
    let project = combine(startProject(letter), notebooks);
    assert.deepEqual(project.grewFrom, [letter.from, notebooks.from]);
    assert.equal(project.steps.length, letter.steps.length + notebooks.steps.length);
    assert.equal(combine(project, notebooks), project, "twice changes nothing");
    project = project.steps.reduce((p, _, i) => editStep(p, i, `My step ${i}`), project);
    assert.ok(project.steps.every((s) => s.from === null));
    assert.deepEqual(project.grewFrom, [letter.from, notebooks.from]);
  });
  it("can be finished only when every step is done", () => {
    const project = startProject(letter);
    assert.equal(readyToFinish(project), false);
    const done = { ...project, steps: project.steps.map((s) => ({ ...s, done: true })) };
    assert.equal(readyToFinish(done), true);
    assert.equal(readyToFinish(editStep(done, 0, "  ")), false);
    assert.equal(readyToFinish({ ...done, steps: [] }), false);
  });
});
