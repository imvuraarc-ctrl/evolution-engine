// Design DNA v2 tokens: every allowed colour pair meets WCAG 2.2 AA, the CSS
// mirrors the TypeScript values, the grain stays at or under 3%, reduced
// motion stops every animation, only the console frame and the screens already
// moved over (Stage 1: the Overview) use the tokens, the
// dot-matrix voice stays in its two places, and no console brand appears in
// the product (the inspiration may be named in docs/design only).
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { contrastRatio, DNA_COLORS, measuredPairs, NIGHT_COLORS, nightPairs, relativeLuminance } from "@/lib/design/tokens";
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

function everyFile(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? everyFile(full) : [full];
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

  it("the night palette meets the same minimums, and the CSS mirrors it", () => {
    assert.deepEqual(nightPairs().filter((p) => p.ratio < p.min), []);
    const block = /\.dna-night,\s*\.dna-polymer \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    for (const [name, value] of Object.entries(NIGHT_COLORS)) assert.match(block, new RegExp(`--color-dna-${kebab(name)}: ${value};`), name);
  });

  it("the main background is champagne white (owner decision, 2026-12-27)", () => {
    assert.ok(relativeLuminance(DNA_COLORS.base) > 0.85);
    assert.match(css, new RegExp(`--color-canvas: ${DNA_COLORS.base};`));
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

/** Rollout Stage 1: the console frame and the Overview. Every other screen keeps its old style until its own stage. */
const MIGRATED = [
  path.join("app", "layout.tsx"), // loads the four type voices
  path.join("app", "(workspace)", "layout.tsx"),
  path.join("app", "(workspace)", "page.tsx"),
  path.join("components", "console") + path.sep,
  path.join("components", "shell") + path.sep,
  path.join("components", "home") + path.sep, // Home and the engine's voice (Phase 4)
];

describe("Design DNA rollout boundaries", () => {
  it("only the console frame and migrated screens use the dna tokens", () => {
    const users = [path.join(root, "components"), ...readdirSync(path.join(root, "app")).filter((n) => n !== "design-preview").map((n) => path.join(root, "app", n))]
      .flatMap((p) => (statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(p) ? [p] : []))
      .filter((file) => /\bdna-|--dna-|font-dna|text-dna|bg-dna/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file));
    assert.deepEqual(users.filter((file) => !MIGRATED.some((allowed) => file === allowed || file.startsWith(allowed))), []);
    assert.ok(users.includes(path.join("app", "(workspace)", "page.tsx")), "the Overview has moved over");
  });

  it("Stage 2 screens sit on a champagne display", () => {
    // Each converted group marks its content once, in its layout.
    const converted = [
      path.join("app", "(workspace)", "agents", "layout.tsx"), // group 1: Agents, Tasks, Coordination
      path.join("app", "(workspace)", "evolution-lab", "layout.tsx"), // group 2: Evo Lab
      // group 3: Projects, Objectives, Activity, Settings
      ...["projects", "objectives", "activity", "settings"].map((section) => path.join("app", "(workspace)", section, "layout.tsx")),
    ];
    for (const file of converted) assert.match(readFileSync(path.join(root, file), "utf8"), /data-display="champagne"/, file);
  });

  it("the preview is not in the navigation and is not indexed", () => {
    assert.ok(workspaceNav.every((item) => !(item.href as string).includes("design-preview")));
    const layout = readFileSync(path.join(root, "app", "design-preview", "layout.tsx"), "utf8");
    assert.match(layout, /robots: \{ index: false, follow: false \}/);
  });

  it("the preview never touches the database or the AI", () => {
    const preview = files(path.join(root, "app", "design-preview")).map((f) => readFileSync(f, "utf8")).join("\n");
    assert.doesNotMatch(preview, /@\/server\/|server-only|node:sqlite|fetch\(|"use server"/);
    // It shares the console parts that only draw, never the ones that read live data.
    assert.doesNotMatch(preview, /console-status|live-companion|startup-ritual/);
    for (const shared of ["companion.tsx", "meridian.tsx", "startup-parts.tsx", "lab-icon.tsx", "environment.tsx", "glow-layer.tsx", "translucency-switch.tsx"]) {
      assert.doesNotMatch(readFileSync(path.join(root, "components", "console", shared), "utf8"), /fetch\(|@\/server\//, shared);
    }
  });
});

describe("Console 2050 boundaries", () => {
  it("sapphire is the machine's voice: live-work components, plus a thin static edge on engine cards", () => {
    // Glow, pulse, orbit and filled marks only where live AI work is drawn; nowhere else in the product.
    const allowed = new Set([
      path.join("components", "console", "companion.tsx"), // the running state
      path.join("components", "console", "glow-layer.tsx"), // the work glow (only while a run is live)
      path.join("components", "console", "meridian.tsx"), // the live node
      path.join("components", "ui", "tag.tsx"), // the "live" tone, used only for running work (below)
      path.join("components", "home", "parts.tsx"), // the engine-card edge: a thin static hairline (below)
    ]);
    const product = [path.join(root, "components"), ...readdirSync(path.join(root, "app")).filter((n) => n !== "design-preview").map((n) => path.join(root, "app", n))]
      .flatMap((p) => (statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(p) ? [p] : []))
      .filter((file) => /sapphire|\b(?:text|bg|ring)-live\b/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file));
    assert.deepEqual(product.filter((name) => !allowed.has(name)), []);
    // The "live" (sapphire) tag tone is given only to work in progress.
    const tags = readFileSync(path.join(root, "components", "agents", "tags.tsx"), "utf8");
    assert.deepEqual([...tags.matchAll(/(\w+): "live"/g)].map((m) => m[1]), ["running", "running"]);
    // The engine-card edge (proposed feed) is a static hairline: an inset edge, never animated or filled.
    for (const file of [path.join("app", "design-preview", "home", "_components", "feed.tsx"), path.join("components", "home", "parts.tsx")]) {
      const source = readFileSync(path.join(root, file), "utf8");
      const edge = source.match(/const machineEdge = "([^"]+)"/)?.[1] ?? "";
      assert.match(edge, /^shadow-\[inset_2px_0_0_var\(--color-dna-sapphire\)/, file);
      assert.doesNotMatch(edge, /animate|bg-dna-sapphire|glow/, file);
      // The only sapphire in the real Home is that edge.
      if (file.startsWith("components")) assert.equal(source.match(/sapphire/g)?.length, 1, `${file}: sapphire only in the edge`);
    }
  });

  it("the dot-matrix voice is used only by the Companion Module and the start-up ritual (plus its specimen)", () => {
    const allowed = new Set([
      path.join("components", "console", "companion.tsx"),
      path.join("components", "console", "startup-parts.tsx"),
      path.join("components", "console", "startup-ritual.tsx"),
      path.join("app", "design-preview", "page.tsx"),
      // The proposed top bar's Companion instrument (the Companion, relocated; preview only).
      path.join("app", "design-preview", "home", "_components", "frame.tsx"),
      // The Companion instrument in the real top bar (approved 2026-12-12).
      path.join("components", "shell", "top-nav.tsx"),
    ]);
    const users = [path.join(root, "app"), path.join(root, "components")]
      .flatMap(files)
      .filter((file) => /\bdna-dot\b|font-dna-dot/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file));
    assert.deepEqual(users.filter((name) => !allowed.has(name)), []);
    const page = readFileSync(path.join(root, "app", "design-preview", "page.tsx"), "utf8");
    assert.equal(page.match(/\bdna-dot\b/g)?.length, 1, "page.tsx: only the type specimen");
  });

  it("no console brand name appears in code, assets, file names or tests", () => {
    const brand = /dreamcast|\bsega\b|visual ?memory unit|\bvmu\b|\bminecraft\b|\bmojang\b|\bthe sims\b|\bmaxis\b/i;
    const scanned = ["app", "components", "lib", "server", "e2e", "tests", "public", "city/app", "city/components", "city/server", "city/e2e", "city/tests"]
      .map((dir) => path.join(root, dir))
      .filter((dir) => { try { return statSync(dir).isDirectory(); } catch { return false; } })
      .flatMap((dir) => everyFile(dir));
    const hits = scanned.filter((file) => {
      if (brand.test(path.basename(file))) return true;
      if (file === path.join(root, "tests", "design-tokens.test.mts")) return false; // this check itself
      return /\.(tsx?|mts|mjs|css|json|svg|md)$/.test(file) && brand.test(readFileSync(file, "utf8"));
    });
    assert.deepEqual(hits, []);
  });

  it("the public names are Evo Engine and Evo Lab: the old names never show in what people see or the model reads (comments aside)", () => {
    const scanned = ["app", "components", "lib", "server", "city/app", "city/components", "city/server"].flatMap((dir) => everyFile(path.join(root, dir)));
    const hits = scanned
      .filter((file) => /\.(tsx?|css)$/.test(file))
      .flatMap((file) =>
        readFileSync(file, "utf8")
          .split(/\r?\n/)
          .filter((line) => /evolution (engine|lab)|>Evolution<\/span>/i.test(line) && !/^\s*(\*|\/\/|\/\*)/.test(line))
          .map((line) => `${path.relative(root, file)}: ${line.trim()}`),
      );
    assert.deepEqual(hits, []);
  });

  it("cultural inspirations and the trade-route name may be named in docs/ only, never in the product or a model prompt", () => {
    const named = /spacehey|friend ?project|friend ?rewind|\bameba\b|silk ?road|dreamcast|\bsega\b|visual ?memory unit|\bvmu\b/i;
    const point = /\bPOINT\b/; // the inspiration's name in capitals; the ordinary word "point" is fine
    const scanned = ["app", "components", "lib", "server", "e2e", "public", "city/app", "city/components", "city/server", "city/e2e"]
      .map((dir) => path.join(root, dir))
      .filter((dir) => { try { return statSync(dir).isDirectory(); } catch { return false; } })
      .flatMap((dir) => everyFile(dir));
    // The model prompts live in the product folders, so they are scanned too.
    for (const prompt of [["lib", "domain", "engine-prompt.ts"], ["server", "intelligence", "prompts.ts"], ["server", "agents", "runtime.ts"]]) {
      assert.ok(scanned.includes(path.join(root, ...prompt)), prompt.join("/"));
    }
    const hits = scanned.filter((file) => {
      if (named.test(path.basename(file))) return true;
      if (!/\.(tsx?|mts|mjs|css|json|svg|md)$/.test(file)) return false;
      const text = readFileSync(file, "utf8");
      if (point.test(text)) return true;
      // This test names them itself; the console names are also checked by the test above.
      return file !== path.join(root, "tests", "design-tokens.test.mts") && named.test(text);
    });
    assert.deepEqual(hits, []);
  });
});

describe("Translucency levels", () => {
  it("every text colour on every translucent surface meets 4.5:1 in the worst case, at every level", async () => {
    const { TRANSLUCENCY_LEVELS, translucencyContrast } = await import("@/lib/design/tokens");
    const failures = TRANSLUCENCY_LEVELS.flatMap(translucencyContrast).filter((m) => !m.passes);
    assert.deepEqual(failures, []);
  });

  it("the CSS mirrors each level's values exactly", async () => {
    const { TRANSLUCENCY, TRANSLUCENCY_LEVELS } = await import("@/lib/design/tokens");
    const flat = css.replace(/\r\n/g, "\n");
    for (const level of TRANSLUCENCY_LEVELS) {
      const block = new RegExp(`\\[data-translucency="${level}"\\] \\{([^}]*)\\}`).exec(flat)?.[1];
      assert.ok(block, `${level}: block found`);
      const read = (name: string) => Number(new RegExp(`--tl-${name}: ([\\d.]+)`).exec(block!)?.[1]);
      const t = TRANSLUCENCY[level];
      assert.deepEqual(
        { rail: read("rail"), topBar: read("top-bar"), display: read("display"), blurPx: read("blur"), environment: read("environment") },
        t,
        level,
      );
    }
  });

  it("the environment and glow are never stronger than the contrast model assumes", async () => {
    const { ENVIRONMENT } = await import("@/lib/design/tokens");
    assert.match(css, new RegExp(`@utility dna-environment \\{\\s*background-color: ${ENVIRONMENT.ground};`));
    assert.match(css, /\.dna-environment-lines \{\s*opacity: calc\(0\.45 \* var\(--tl-environment, 0\)\);/);
    assert.equal(ENVIRONMENT.lineMaxAlpha, 0.45);
    // The brightest glow stop is the model's maximum, and no glow stop is stronger.
    const glowStops = [...css.matchAll(/rgb\(121 162 255 \/ ([\d.]+)\)/g)].map((m) => Number(m[1]));
    assert.ok(glowStops.length >= 2 && Math.max(...glowStops) <= ENVIRONMENT.glowMaxAlpha, `glow stops ${glowStops}`);
    // Line-work strokes never exceed full opacity before the 0.45 cap.
    const environment = readFileSync(path.join(root, "components", "console", "environment.tsx"), "utf8");
    for (const m of environment.matchAll(/strokeOpacity=\{([\d.]+)\}/g)) assert.ok(Number(m[1]) <= 1);
  });

  it("surfaces turn solid for reduced transparency, forced colours and browsers without frosting", () => {
    const flat = css.replace(/\r\n/g, "\n");
    for (const condition of ["@media (prefers-reduced-transparency: reduce)", "@media (forced-colors: active)", "@supports not ((backdrop-filter: blur(1px))"]) {
      const at = flat.indexOf(condition);
      assert.ok(at >= 0, condition);
      const block = flat.slice(at, flat.indexOf("}\n}", at));
      for (const v of ["--tl-rail: 1;", "--tl-top-bar: 1;", "--tl-display: 1;", "--tl-blur: 0px;"]) assert.ok(block.includes(v), `${condition}: ${v}`);
    }
  });

  it("backdrop blur is used only by the frame and overlays, never by a content display", () => {
    const utilities = [...css.matchAll(/@utility ([\w-]+) \{([\s\S]*?)\n\}/g)];
    const blurred = utilities.filter((m) => /backdrop-filter/.test(m[2])).map((m) => m[1]);
    assert.deepEqual(blurred.sort(), ["dna-frame-bar", "dna-frame-rail", "dna-surface-overlay"]);
  });
});
