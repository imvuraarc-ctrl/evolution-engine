/**
 * Design DNA v2, "The Instrument": the colour tokens of the Obsidian theme.
 *
 * This file is the single source of the values; the "Design DNA v2" section of `app/globals.css` mirrors them
 * as CSS custom properties (a unit test keeps the two in sync and checks
 * every contrast pair below). Nothing here is used by the existing screens
 * yet: only /design-preview reads it.
 *
 * Semantic light: colour carries meaning, never decoration.
 *   gold     = human authority (the owner's decisions; rare)
 *   sapphire = machine intelligence at work (live AI activity only)
 *   amber    = needs attention
 *   oxide    = error
 */

export const DNA_COLORS = {
  /** Body of the instrument: the page background. */
  base: "#0d0e11",
  /** Raised surfaces: cards, panels, the navigation rail. */
  raised: "#15171b",
  /** Solid fallback for the smoked-glass overlay (menus, dialogs). */
  overlay: "#1d1f24",

  /** Primary text and content. */
  ivory: "#ebe5d8",
  /** Secondary text, labels. */
  titanium: "#a7abb2",
  /** Tertiary text: timestamps, hints. Still AA on every surface. */
  titaniumDim: "#8b9098",

  /** Hairline dividers between content. Decorative only: never the sole boundary of a control. */
  lineFaint: "#24272d",
  /** Boundaries of controls and gauge tracks: at least 3:1 against every surface. */
  lineStrong: "#6c717a",

  /** Human authority: the one primary action, approvals, confirmations. */
  gold: "#d6b878",
  /** Text on a gold fill. */
  onGold: "#1a150b",
  /** Machine intelligence at work: live runs, replies being written. */
  sapphire: "#79a2ff",
  /** Needs attention: awaiting approval, context shortened, budget near its limit. */
  amber: "#eaa14e",
  /** Errors only. */
  oxide: "#ea7a6c",
} as const;

export type DnaColor = keyof typeof DNA_COLORS;

/** Roles, as shown in the preview's palette. */
export const DNA_COLOR_ROLES: Record<DnaColor, string> = {
  base: "Obsidian · page background",
  raised: "Raised surface · cards, rail",
  overlay: "Overlay · menus, dialogs (under smoked glass)",
  ivory: "Ivory · primary text",
  titanium: "Titanium · secondary text",
  titaniumDim: "Titanium dim · tertiary text",
  lineFaint: "Hairline · decorative dividers",
  lineStrong: "Titanium line · control boundaries",
  gold: "Champagne gold · human authority",
  onGold: "Text on gold",
  sapphire: "Sapphire · machine at work",
  amber: "Amber · needs attention",
  oxide: "Oxide · errors",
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

export const DNA_CONTRAST_PAIRS: readonly ContrastPair[] = [
  ...SURFACES.flatMap((bg): ContrastPair[] => [
    { fg: "ivory", bg, use: "Primary text", min: 4.5 },
    { fg: "titanium", bg, use: "Secondary text", min: 4.5 },
    { fg: "titaniumDim", bg, use: "Tertiary text", min: 4.5 },
    { fg: "gold", bg, use: "Gold text and marks (human authority)", min: 4.5 },
    { fg: "sapphire", bg, use: "Sapphire text and marks (live AI work)", min: 4.5 },
    { fg: "amber", bg, use: "Amber text and marks (attention)", min: 4.5 },
    { fg: "oxide", bg, use: "Error text and marks", min: 4.5 },
    { fg: "lineStrong", bg, use: "Control boundaries, gauge tracks", min: 3 },
  ]),
  { fg: "onGold", bg: "gold", use: "Label on the gold primary button", min: 4.5 },
];

export function measuredPairs() {
  return DNA_CONTRAST_PAIRS.map((pair) => {
    const ratio = contrastRatio(DNA_COLORS[pair.fg], DNA_COLORS[pair.bg]);
    return { ...pair, ratio, passes: ratio >= pair.min };
  });
}
