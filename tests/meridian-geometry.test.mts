// The Meridian's geometry must print the same strings on the server and in
// the browser, or React reports a hydration mismatch. The two can disagree in
// the last bits of Math.cos / Math.sin, so the test runs the geometry with
// both functions nudged by a last-bit error (as another JavaScript engine
// might compute them) and requires byte-identical output.
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { arcPath, meridianTicks, polar, round } from "@/lib/design/meridian-geometry";

const realCos = Math.cos;
const realSin = Math.sin;

/** Every string the Meridian and its gauges print into SVG attributes. */
function printedGeometry(): string {
  const parts: string[] = [];
  for (const tick of meridianTicks()) parts.push(`${tick.x1} ${tick.y1} ${tick.x2} ${tick.y2}`);
  for (let angle = -180; angle <= 180; angle += 5) {
    for (const radius of [3.5, 4.25, 16, 17, 18.5, 19.5, 20.5, 21, 22, 22.5]) parts.push(polar(radius, angle).join(" "));
  }
  parts.push(arcPath(17, -225, 45), arcPath(16, -107, 197), arcPath(4.25, -60, 210, 6));
  return parts.join("\n");
}

/** Makes Math.cos / Math.sin differ in the last bits, the way another engine might. */
function nudgeTrig(direction: 1 | -1) {
  Math.cos = (x: number) => {
    const value = realCos(x);
    return value + direction * Math.abs(value) * Number.EPSILON * 4;
  };
  Math.sin = (x: number) => {
    const value = realSin(x);
    return value + direction * Math.abs(value) * Number.EPSILON * 4;
  };
}

afterEach(() => {
  Math.cos = realCos;
  Math.sin = realSin;
});

describe("Meridian geometry", () => {
  it("prints identical strings when the trigonometry differs in the last bits (server vs browser)", () => {
    const reference = printedGeometry();
    nudgeTrig(1);
    const higher = printedGeometry();
    nudgeTrig(-1);
    const lower = printedGeometry();
    assert.equal(higher, reference);
    assert.equal(lower, reference);
  });

  it("uses at most 3 decimals and never -0", () => {
    for (const value of printedGeometry().split(/[\s,]+/).filter((token) => /^-?\d/.test(token))) {
      assert.match(value, /^-?\d+(\.\d{1,3})?$/, value);
      assert.notEqual(value, "-0");
    }
    assert.equal(Object.is(round(-0.0001), 0), true);
  });

  it("keeps the construction: ring r16 at the top-left node, cardinal ticks longer", () => {
    assert.deepEqual(polar(16, -135), [12.686, 12.686]);
    const ticks = meridianTicks();
    assert.equal(ticks.length, 12);
    assert.deepEqual(ticks[0], { x1: 24, y1: 5.5, x2: 24, y2: 2, cardinal: true });
    assert.equal(ticks.filter((t) => t.cardinal).length, 4);
  });
});
