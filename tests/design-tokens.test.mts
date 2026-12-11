// Design DNA v2 tokens: every allowed colour pair meets WCAG 2.2 AA, the CSS
// mirrors the TypeScript values, the grain stays at or under 3%, reduced
// motion stops every animation, and no existing screen uses the tokens yet.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { contrastRatio, DNA_COLORS, measuredPairs, relativeLuminance } from "@/lib/design/tokens";
import { workspaceNav } from "@/lib/navigation";

const root = path.resolve(import.meta.dirname, "..");
const css = readFileSync(path.join(root, "app", "globals.css"), "utf8");
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe("WCAG contrast maths", () => {
  it("matches known reference values", () => {
    assert.equal(relativeLuminance("#000000"), 0);
    assert.equal(relativeLuminance("#ffffff"), 1);
    assert.equal(contrastRatio("#000000", "#ffffff"), 21);
    assert.equal(contrastRatio("#777777", "#ffffff").toFixed(2), "4.48");
    assert.equal(contrastRatio("#ffffff", "#777777"), contrastRatio("#777777", "#ffffff"));
  });
});

describe("Design DNA tokens", () => {
  it("every allowed pair meets its WCAG 2.2 AA minimum (4.5 text, 3 boundaries)", () => {
    const failures = measuredPairs().filter((p) => !p.passes).map((p) => `${p.fg} on ${p.bg}: ${p.ratio.toFixed(2)}`);
    assert.deepEqual(failures, []);
    assert.ok(measuredPairs().length >= 25);
  });

  it("the CSS mirrors every TypeScript colour exactly", () => {
    for (const [name, value] of Object.entries(DNA_COLORS)) {
      const match = new RegExp(`--color-dna-${kebab(name)}:\\s*(#[0-9a-f]{6});`, "i").exec(css);
      assert.ok(match, `--color-dna-${kebab(name)} is missing from app/globals.css`);
      assert.equal(match[1].toLowerCase(), value, `--color-dna-${kebab(name)}`);
    }
  });

  it("the grain is at most 3% opacity", () => {
    const grain = /--dna-grain:[^;]*opacity='([\d.]+)'/.exec(css);
    assert.ok(grain);
    assert.ok(Number(grain[1]) <= 0.03, `grain opacity ${grain[1]}`);
  });

  it("reduced motion turns every animation and transition off inside .dna", () => {
    const block = /@media \(prefers-reduced-motion: reduce\) \{\s*\.dna \*,[^}]*animation: none !important;\s*transition: none !important;/.exec(css);
    assert.ok(block);
  });

  it("only opacity and transform are animated", () => {
    const keyframes = [...css.matchAll(/@keyframes dna-[\w-]+ \{([\s\S]*?)\n\}/g)].map((m) => m[1]);
    assert.ok(keyframes.length >= 2);
    for (const body of keyframes) {
      const properties = [...body.matchAll(/([a-z-]+):/g)].map((m) => m[1]);
      assert.deepEqual(properties.filter((p) => p !== "opacity" && p !== "transform"), []);
    }
  });
});

describe("Design DNA is preview-only until approved", () => {
  it("no existing screen or shared component uses the dna tokens", () => {
    const users = [path.join(root, "components"), ...readdirSync(path.join(root, "app")).filter((n) => n !== "design-preview").map((n) => path.join(root, "app", n))]
      .filter((p) => statSync(p).isDirectory())
      .flatMap(files)
      .filter((file) => /\bdna-|--dna-|font-dna|text-dna|bg-dna/.test(readFileSync(file, "utf8")));
    assert.deepEqual(users, []);
  });

  it("the preview is not in the navigation and is not indexed", () => {
    assert.ok(workspaceNav.every((item) => !(item.href as string).includes("design-preview")));
    const layout = readFileSync(path.join(root, "app", "design-preview", "layout.tsx"), "utf8");
    assert.match(layout, /robots: \{ index: false, follow: false \}/);
  });

  it("the preview never touches the database or the AI", () => {
    const preview = files(path.join(root, "app", "design-preview")).map((f) => readFileSync(f, "utf8")).join("\n");
    assert.doesNotMatch(preview, /@\/server\/|server-only|node:sqlite|fetch\(|"use server"/);
  });
});
