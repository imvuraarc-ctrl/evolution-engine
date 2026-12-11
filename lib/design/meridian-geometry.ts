/**
 * Geometry of the Meridian (the signature ring, its ticks and node), shared
 * by the server and the browser.
 *
 * Every coordinate is rounded to 3 decimals. Math.cos and Math.sin may
 * differ in the last bits between the server (Node) and a browser, which
 * made React report a hydration mismatch ("7.112504626203453" vs
 * "7.1125046262034495"). Rounding to a thousandth of a unit (a 48-unit
 * drawing, so far below a pixel) makes both sides print the same string.
 */

const PRECISION = 1000;

/** Rounds to 3 decimals, and never returns -0. */
export function round(value: number): number {
  const rounded = Math.round(value * PRECISION) / PRECISION;
  return rounded === 0 ? 0 : rounded;
}

export const MERIDIAN_CENTRE = 24;

/** Point at `radius` and `degrees` (0 = 3 o'clock, -90 = 12 o'clock) from the centre. */
export function polar(radius: number, degrees: number, centre = MERIDIAN_CENTRE): [number, number] {
  const rad = (degrees * Math.PI) / 180;
  return [round(centre + radius * Math.cos(rad)), round(centre + radius * Math.sin(rad))];
}

/** SVG path of a clockwise arc from `from` to `to` degrees. */
export function arcPath(radius: number, from: number, to: number, centre = MERIDIAN_CENTRE): string {
  const [x0, y0] = polar(radius, from, centre);
  const [x1, y1] = polar(radius, to, centre);
  const large = to - from > 180 ? 1 : 0;
  return `M ${x0} ${y0} A ${radius} ${radius} 0 ${large} 1 ${x1} ${y1}`;
}

export type Tick = { x1: number; y1: number; x2: number; y2: number; cardinal: boolean };

/** The twelve ticks: r19.5–21, cardinals (12, 3, 6, 9 o'clock) r18.5–22. */
export function meridianTicks(): Tick[] {
  return Array.from({ length: 12 }, (_, i) => {
    const deg = i * 30 - 90;
    const cardinal = i % 3 === 0;
    const [x1, y1] = polar(cardinal ? 18.5 : 19.5, deg);
    const [x2, y2] = polar(cardinal ? 22 : 21, deg);
    return { x1, y1, x2, y2, cardinal };
  });
}
