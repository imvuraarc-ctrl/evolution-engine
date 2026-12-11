import type { Page } from "@playwright/test";
import { CONTENT_UNDER_TOP_BAR, environmentBackdrops, type TranslucencyLevel } from "../../lib/design/tokens";

/**
 * Text visibility check: every visible piece of text on the page, measured
 * against what is really behind it. The background is built up from the
 * element's own and its ancestors' background colours (and gradient stops,
 * taking the worst stop), laid over each "backdrop": the colours that can
 * show through a translucent surface (the environment layer at its lightest
 * and darkest, the work glow, and, under the sticky top bar, the content
 * that scrolls beneath it). The lowest ratio wins.
 *
 * WCAG 2.2 AA: 4.5:1 for text, 3:1 for large text (24px, or 18.66px bold).
 */

export type Backdrops = {
  /** What can be behind anything (the fixed environment layer, the glow). */
  everywhere: string[];
  /** Extra: what can scroll under the sticky top bar. */
  underTopBar: string[];
};

export type ContrastFailure = { text: string; ratio: number; needed: number; color: string };

export async function findLowContrastText(page: Page, backdrops: Backdrops): Promise<{ checked: number; failures: ContrastFailure[]; unparsed: number }> {
  return page.evaluate((backdrops) => {
    type RGBA = [number, number, number, number];

    const parse = (value: string): RGBA | null => {
      const m = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/.exec(value);
      if (m) {
        const alpha = m[4] === undefined ? 1 : m[4].endsWith("%") ? Number(m[4].slice(0, -1)) / 100 : Number(m[4]);
        return [Number(m[1]), Number(m[2]), Number(m[3]), alpha];
      }
      const srgb = /color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/.exec(value);
      if (srgb) return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255, srgb[4] === undefined ? 1 : Number(srgb[4])];
      if (value === "transparent") return [0, 0, 0, 0];
      const hex = /^#([0-9a-f]{6})$/i.exec(value);
      if (hex) return [parseInt(hex[1].slice(0, 2), 16), parseInt(hex[1].slice(2, 4), 16), parseInt(hex[1].slice(4, 6), 16), 1];
      return null;
    };
    const over = (top: RGBA, under: RGBA): RGBA => {
      const a = top[3];
      return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1];
    };
    const channel = (c: number) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const lum = (c: RGBA) => 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
    const ratio = (a: RGBA, b: RGBA) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };

    /** Colours of one element's background: its colour, then each gradient stop as an alternative. */
    const layerOptions = (style: CSSStyleDeclaration): RGBA[][] => {
      const layers: RGBA[][] = [];
      const color = parse(style.backgroundColor);
      if (color && color[3] > 0) layers.push([color]);
      const image = style.backgroundImage;
      if (image && image !== "none" && image.includes("gradient")) {
        const stops = [...image.matchAll(/rgba?\([^)]*\)|color\(srgb[^)]*\)/g)].map((m) => parse(m[0])).filter((c): c is RGBA => c !== null && c[3] > 0);
        if (stops.length > 0) layers.push(stops);
      }
      return layers;
    };

    const failures: { text: string; ratio: number; needed: number; color: string }[] = [];
    let checked = 0;
    let unparsed = 0;
    const header = document.querySelector("header.sticky");

    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      const ownText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== "");
      if (!ownText) continue;
      if (el.closest("script, style, noscript, template, [hidden], dialog:not([open])")) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) continue; // screen-reader-only text
      const style = getComputedStyle(el);
      const fg = parse(style.color);
      if (!fg) {
        unparsed++;
        continue;
      }
      // Layers from the outermost ancestor inwards (html and body sit under the environment, so they are skipped).
      const chain: RGBA[][] = [];
      for (let node: HTMLElement | null = el; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
        chain.unshift(...layerOptions(getComputedStyle(node)));
      }
      const inTopBar = header !== null && header.contains(el);
      const behind = [...backdrops.everywhere, ...(inTopBar ? backdrops.underTopBar : [])].map((c) => parse(c)!);

      let worst = Infinity;
      const walk = (index: number, base: RGBA) => {
        if (index === chain.length) {
          worst = Math.min(worst, ratio(over(fg, base), base));
          return;
        }
        for (const option of chain[index]) walk(index + 1, over(option, base));
      };
      for (const b of behind) walk(0, b);

      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const needed = large ? 3 : 4.5;
      checked++;
      if (worst < needed - 0.005) {
        failures.push({ text: el.textContent!.trim().slice(0, 60), ratio: Math.round(worst * 100) / 100, needed, color: style.color });
      }
    }
    return { checked, failures, unparsed };
  }, backdrops);
}

/**
 * What can show through the console's surfaces at a translucency level: the
 * environment's lightest and darkest points with and without the glow (from
 * the same tokens the unit test measures), and, under the top bar, the
 * content that scrolls beneath it.
 */
export function backdropsFor(level: TranslucencyLevel): Backdrops {
  return { everywhere: environmentBackdrops(level), underTopBar: [...CONTENT_UNDER_TOP_BAR] };
}

/** The default level's backdrops (Strong). */
export const APP_BACKDROPS: Backdrops = backdropsFor("strong");

/** Fails with a readable list when any text is below its WCAG AA minimum. */
export function describeFailures(where: string, result: { failures: ContrastFailure[] }): string {
  return `${where}: ${result.failures.map((f) => `"${f.text}" ${f.ratio}:1 (needs ${f.needed}:1, colour ${f.color})`).join("; ")}`;
}
