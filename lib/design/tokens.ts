/**
 * Design DNA v3, "Console 2050": the colour tokens. Content sits on champagne
 * white displays (owner decision 2026-12-27; they were obsidian black before),
 * set in the ceramic console body (top bar, Companion Module frame). The night
 * palette stays for the few things that are dark by nature: the Companion's
 * window and the City seen from the air at night.
 *
 * This file is the single source of the values; the "Design DNA v2" section of `app/globals.css` mirrors them
 * as CSS custom properties (a unit test keeps the two in sync and checks
 * every contrast pair below). Nothing here is used by the existing screens
 * yet: only /design-preview reads it.
 *
 * Semantic light: colour carries meaning, never decoration.
 *   gold     = human authority (the owner's decisions; rare)
 *   sapphire = the machine's voice: glow and motion only while AI work is live;
 *              a thin static edge on engine-written cards (owner decision 2026-12-11)
 *   amber    = needs attention
 *   oxide    = error
 */

export const DNA_COLORS = {
  /** Body of the instrument: the page background. */
  base: "#f8f2e6",
  /** Raised surfaces: cards, panels, the navigation rail. */
  raised: "#fdf9f1",
  /** Solid fallback for the smoked-glass overlay (menus, dialogs). */
  overlay: "#fffdf8",

  /** Primary text and content. */
  ink: "#1f1d19",
  /** Secondary text, labels. */
  titanium: "#4f5259",
  /** Tertiary text: timestamps, hints. Still AA on every surface. */
  titaniumDim: "#5f6269",

  /** Hairline dividers between content. Decorative only: never the sole boundary of a control. */
  lineFaint: "#e2d8c4",
  /** Boundaries of controls and gauge tracks: at least 3:1 against every surface. */
  lineStrong: "#7b7a78",

  /** Human authority: the one primary action, approvals, confirmations. */
  gold: "#76540f",
  /** The fill of the one primary button (text and thin marks use the deeper gold). */
  goldFill: "#d0a550",
  /** Text on a gold fill. */
  onGold: "#1a150b",
  /** Machine intelligence at work: live runs, replies being written. */
  sapphire: "#2449b0",
  /** Needs attention: awaiting approval, context shortened, budget near its limit. */
  amber: "#804507",
  /** Errors only. */
  oxide: "#953125",

  /* Ceramic: the console body (frame only, never content areas). */
  /** Warm ivory ceramic: the navigation rail and top bar. */
  ceramic: "#e6e0d4",
  /** Raised ceramic: controls on the body, lit from the top-left. */
  ceramicRaised: "#f0ebe1",
  /** Pressed ceramic: a control held down or the current page in the rail. */
  ceramicPressed: "#d8d1c3",
  /** Text on ceramic. */
  onCeramic: "#1f1d19",
  /** Secondary text and titanium details on ceramic. */
  titaniumOnCeramic: "#4f5259",
  /** Control boundaries on ceramic: at least 3:1. */
  lineOnCeramic: "#6e7076",
  /** The same four meanings, deep enough for ceramic. */
  goldOnCeramic: "#6d4f19",
  sapphireOnCeramic: "#2449b0",
  amberOnCeramic: "#804507",
  oxideOnCeramic: "#953125",
} as const;

export type DnaColor = keyof typeof DNA_COLORS;

/** The same roles on dark: `.dna-night` and `.dna-polymer` in app/globals.css (a unit test keeps them in step). */
export const NIGHT_COLORS = {
  base: "#0d0e11",
  raised: "#15171b",
  overlay: "#1d1f24",
  ink: "#ebe5d8",
  titanium: "#a7abb2",
  titaniumDim: "#8b9098",
  lineFaint: "#24272d",
  lineStrong: "#6c717a",
  gold: "#d6b878",
  goldFill: "#d6b878",
  onGold: "#1a150b",
  sapphire: "#79a2ff",
  amber: "#eaa14e",
  oxide: "#ea7a6c",
} as const;

/** Roles, as shown in the preview's palette. */
export const DNA_COLOR_ROLES: Record<DnaColor, string> = {
  base: "Champagne white · page background",
  raised: "Raised surface · cards, rail",
  overlay: "Overlay · menus, dialogs",
  ink: "Ink · primary text",
  titanium: "Titanium · secondary text",
  titaniumDim: "Titanium dim · tertiary text",
  lineFaint: "Hairline · decorative dividers",
  lineStrong: "Titanium line · control boundaries",
  gold: "Deep gold · human authority",
  goldFill: "Gold · the primary button",
  onGold: "Text on the gold button",
  sapphire: "Sapphire · machine at work",
  amber: "Amber · needs attention",
  oxide: "Oxide · errors",
  ceramic: "Ceramic · console body (rail, top bar)",
  ceramicRaised: "Raised ceramic · controls on the body",
  ceramicPressed: "Pressed ceramic · held control, current page",
  onCeramic: "Graphite · text on ceramic",
  titaniumOnCeramic: "Titanium · secondary text on ceramic",
  lineOnCeramic: "Titanium line · boundaries on ceramic",
  goldOnCeramic: "Deep gold · human authority on ceramic",
  sapphireOnCeramic: "Deep sapphire · machine at work on ceramic",
  amberOnCeramic: "Deep amber · attention on ceramic",
  oxideOnCeramic: "Deep oxide · errors on ceramic",
};

/** WCAG 2.x relative luminance of a #rrggbb colour. */
export function relativeLuminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Not a #rrggbb colour: ${hex}`);
  const channel = (offset: number) => {
    const value = parseInt(match[1].slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/** WCAG 2.x contrast ratio between two #rrggbb colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * Every foreground/background pair the language allows, with the WCAG 2.2
 * AA minimum it must meet: 4.5 for text, 3 for large text and UI boundaries.
 */
export type ContrastPair = { fg: DnaColor; bg: DnaColor; use: string; min: 4.5 | 3 };

const SURFACES = ["base", "raised", "overlay"] as const;
const CERAMICS = ["ceramic", "ceramicRaised", "ceramicPressed"] as const;

export const DNA_CONTRAST_PAIRS: readonly ContrastPair[] = [
  ...SURFACES.flatMap((bg): ContrastPair[] => [
    { fg: "ink", bg, use: "Primary text", min: 4.5 },
    { fg: "titanium", bg, use: "Secondary text", min: 4.5 },
    { fg: "titaniumDim", bg, use: "Tertiary text", min: 4.5 },
    { fg: "gold", bg, use: "Gold text and marks (human authority)", min: 4.5 },
    { fg: "sapphire", bg, use: "Sapphire text and marks (live AI work)", min: 4.5 },
    { fg: "amber", bg, use: "Amber text and marks (attention)", min: 4.5 },
    { fg: "oxide", bg, use: "Error text and marks", min: 4.5 },
    { fg: "lineStrong", bg, use: "Control boundaries, gauge tracks", min: 3 },
  ]),
  { fg: "onGold", bg: "goldFill", use: "Label on the gold primary button", min: 4.5 },
  ...CERAMICS.flatMap((bg): ContrastPair[] => [
    { fg: "onCeramic", bg, use: "Text on the console body", min: 4.5 },
    { fg: "titaniumOnCeramic", bg, use: "Secondary text on the body", min: 4.5 },
    { fg: "goldOnCeramic", bg, use: "Human authority on the body", min: 4.5 },
    { fg: "sapphireOnCeramic", bg, use: "Live AI work on the body", min: 4.5 },
    { fg: "amberOnCeramic", bg, use: "Attention on the body", min: 4.5 },
    { fg: "oxideOnCeramic", bg, use: "Errors on the body", min: 4.5 },
    { fg: "lineOnCeramic", bg, use: "Control boundaries on the body", min: 3 },
  ]),
];

export function measuredPairs() {
  return DNA_CONTRAST_PAIRS.map((pair) => {
    const ratio = contrastRatio(DNA_COLORS[pair.fg], DNA_COLORS[pair.bg]);
    return { ...pair, ratio, passes: ratio >= pair.min };
  });
}

/** Every text colour of the night palette on its own surfaces. */
export function nightPairs() {
  const fgs = ["ink", "titanium", "titaniumDim", "gold", "sapphire", "amber", "oxide", "lineStrong"] as const;
  return SURFACES.flatMap((bg) => fgs.map((fg) => ({ fg, bg, ratio: contrastRatio(NIGHT_COLORS[fg], NIGHT_COLORS[bg]), min: fg === "lineStrong" ? 3 : 4.5 })));
}

/* ------------------------------------------------------------------
 * Translucency (owner direction, Dec 2026): frosted ceramic frame,
 * champagne displays, a quiet environment behind them, and a sapphire glow
 * through the material while AI work is really in progress. Three levels
 * for the owner to choose by eye; the CSS ("Translucency" in
 * app/globals.css) mirrors these values, and a unit test measures every
 * text colour against the worst thing that can show through each surface.
 * ------------------------------------------------------------------ */

export const TRANSLUCENCY_LEVELS = ["subtle", "medium", "strong"] as const;
export type TranslucencyLevel = (typeof TRANSLUCENCY_LEVELS)[number];
/** The owner chose Strong as the standard (2026-12-11); people can change it in Settings. */
export const DEFAULT_TRANSLUCENCY: TranslucencyLevel = "strong";

export type TranslucencyTokens = {
  /** Opacity of the ceramic navigation rail (only the environment is ever behind it). */
  rail: number;
  /** Opacity of the ceramic top bar and the mobile menu (page content scrolls under them). */
  topBar: number;
  /** Opacity of the champagne content display (no blur: the environment shows through). */
  display: number;
  /** Frost on the rail, top bar and overlays only; clearer glass as the level rises. */
  blurPx: number;
  /** How visible the environment's line-work and light are, 0 to 1. */
  environment: number;
};

/**
 * Lowered from first guesses until every text colour meets WCAG AA in the
 * worst case (see translucencyContrast): the top bar and display cannot go
 * below 0.89, because dark content scrolls under the bar and tertiary
 * titanium text sits on the display; the rail can go far lower.
 */
export const TRANSLUCENCY: Record<TranslucencyLevel, TranslucencyTokens> = {
  subtle: { rail: 0.92, topBar: 0.96, display: 0.97, blurPx: 20, environment: 0.55 },
  medium: { rail: 0.8, topBar: 0.93, display: 0.93, blurPx: 12, environment: 0.8 },
  strong: { rail: 0.66, topBar: 0.9, display: 0.9, blurPx: 6, environment: 1 },
};

/** The fixed layer behind the whole app, and the glow. */
export const ENVIRONMENT = {
  /** The ground: a little deeper than the ceramic, so frosted panels read lighter. */
  ground: "#e2dccf",
  /** Meridian line-work; drawn at most at this opacity (times the level's environment). */
  line: "#8f887c",
  lineMaxAlpha: 0.45,
  /** Light pooling from the top-left light source. */
  pool: "#f7f3ec",
  /** Sapphire glow behind the panels while AI work is in progress, at most this opacity. */
  glow: "#79a2ff",
  glowMaxAlpha: 0.45,
  /**
   * Glow inside the rail (between its fill and its text), at most this opacity.
   * Displays get none inside: there it would cost too much contrast, so the
   * glow shows through them only from behind.
   */
  glowInsideRail: 0.15,
} as const;

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const toHex = (c: RGB) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
/** `top` at `alpha` over `under`. */
export function composite(top: string, alpha: number, under: string): string {
  const [t, u] = [rgb(top), rgb(under)];
  return toHex(t.map((v, i) => v * alpha + u[i] * (1 - alpha)) as RGB);
}

/** Everything that can be behind a surface at a level: the environment's lightest and darkest points, with and without the glow. */
export function environmentBackdrops(level: TranslucencyLevel): string[] {
  const env = TRANSLUCENCY[level].environment;
  const lined = composite(ENVIRONMENT.line, ENVIRONMENT.lineMaxAlpha * env, ENVIRONMENT.ground);
  const pooled = composite(ENVIRONMENT.pool, env, ENVIRONMENT.ground);
  const glowing = (under: string) => composite(ENVIRONMENT.glow, ENVIRONMENT.glowMaxAlpha, under);
  return [ENVIRONMENT.ground, lined, pooled, glowing(ENVIRONMENT.ground), glowing(lined), glowing(pooled), "#ffffff"];
}

/** Page content that can scroll under the top bar: obsidian, and the old light screens' darkest and lightest fills. */
export const CONTENT_UNDER_TOP_BAR = ["#0d0e11", "#211b39", "#7c3aed", "#ffffff"] as const;

const FRAME_TEXT = ["onCeramic", "titaniumOnCeramic", "goldOnCeramic", "sapphireOnCeramic", "amberOnCeramic", "oxideOnCeramic"] as const;
const DISPLAY_TEXT = ["ink", "titanium", "titaniumDim", "gold", "sapphire", "amber", "oxide"] as const;

export type TranslucencyMeasurement = { level: TranslucencyLevel; surface: "rail" | "topBar" | "display"; text: DnaColor; worst: number; passes: boolean };

/** Worst-case contrast of every text colour on every translucent surface at a level (all must reach 4.5:1). */
export function translucencyContrast(level: TranslucencyLevel): TranslucencyMeasurement[] {
  const t = TRANSLUCENCY[level];
  const env = environmentBackdrops(level);
  const surfaces = [
    { surface: "rail" as const, fill: DNA_COLORS.ceramic, alpha: t.rail, behind: env, texts: FRAME_TEXT, glowInside: ENVIRONMENT.glowInsideRail },
    { surface: "topBar" as const, fill: DNA_COLORS.ceramic, alpha: t.topBar, behind: [...env, ...CONTENT_UNDER_TOP_BAR], texts: FRAME_TEXT, glowInside: 0 },
    { surface: "display" as const, fill: DNA_COLORS.base, alpha: t.display, behind: env, texts: DISPLAY_TEXT, glowInside: 0 },
  ];
  return surfaces.flatMap(({ surface, fill, alpha, behind, texts, glowInside }) =>
    texts.map((text) => {
      const fills = behind.flatMap((b) => {
        const plain = composite(fill, alpha, b);
        return glowInside > 0 ? [plain, composite(ENVIRONMENT.glow, glowInside, plain)] : [plain];
      });
      const worst = Math.min(...fills.map((bg) => contrastRatio(DNA_COLORS[text], bg)));
      return { level, surface, text, worst: Math.round(worst * 100) / 100, passes: worst >= 4.5 };
    }),
  );
}
