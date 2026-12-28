import { NIGHT_COLORS } from "@/lib/design/tokens";
import { shownExtras, STONES, type House } from "./house";

/**
 * One building, drawn from the choices in house.ts. `air` is the same building seen from above, as it would stand
 * in the City. x runs right, y up, z away from the viewer; light comes from the top-left.
 */
const W = 120;
const D = 80;
const H = 118;
type P = [number, number, number];

export function Building({ house, posts, air = false, yours = false, label }: { house: House; posts: number; air?: boolean; yours?: boolean; label?: string }) {
  const stone = STONES[house.stone];
  const extras = shownExtras(house);
  const at = ([x, y, z]: P): [number, number] => (air ? [x + z * 0.34, -y * 0.62 - z * 0.72] : [x + z * 0.42, -y - z * 0.26]);
  const d = (points: P[]) => points.map((p) => at(p).map((n) => n.toFixed(1)).join(",")).join(" ");
  const face = (points: P[], fill: string, key: string, edge = "#0a0b0d") => <polygon key={key} points={d(points)} fill={fill} stroke={edge} strokeWidth="0.6" strokeLinejoin="round" />;
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, key: string) => [
    face([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], stone.side, `${key}s`),
    face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], stone.top, `${key}t`),
    face([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], stone.front, `${key}f`),
  ];
  const arc = (cx: number, base: number, rx: number, ry: number, z: number): P[] => Array.from({ length: 17 }, (_, i) => [cx - rx * Math.cos((i * Math.PI) / 16), base + ry * Math.sin((i * Math.PI) / 16), z]);

  // The roof; its highest point leaves room in the picture.
  const roof = {
    flat: [
      face([[0, H, 0], [W, H, 0], [W, H, D], [0, H, D]], stone.top, "r"),
      <polyline key="edge" points={d([[5, H, 5], [W - 5, H, 5], [W - 5, H, D - 5], [5, H, D - 5], [5, H, 5]])} fill="none" stroke={stone.side} strokeWidth="1.2" />,
    ],
    gable: [
      face([[W / 2, H + 44, 0], [W / 2, H + 44, D], [0, H, D], [0, H, 0]], stone.top, "l"),
      face([[W / 2, H + 44, 0], [W / 2, H + 44, D], [W, H, D], [W, H, 0]], stone.side, "s"),
      face([[0, H, 0], [W, H, 0], [W / 2, H + 44, 0]], stone.front, "f"),
    ],
    steps: [face([[0, H, 0], [W, H, 0], [W, H, D], [0, H, D]], stone.top, "r"), ...box(16, W - 16, H, H + 22, 18, D, "a"), ...box(34, W - 34, H + 22, H + 42, 38, D, "b")],
    vault: [
      ...Array.from({ length: 16 }, (_, i) => {
        const [a, b] = [arc(W / 2, H, W / 2, 44, 0)[i], arc(W / 2, H, W / 2, 44, 0)[i + 1]];
        return face([a, b, [b[0], b[1], D], [a[0], a[1], D]], i < 9 ? stone.top : stone.side, `v${i}`, i < 9 ? stone.top : stone.side);
      }),
      face([[0, H, 0], ...arc(W / 2, H, W / 2, 44, 0), [W, H, 0]], stone.front, "f"),
    ],
  }[house.roof];

  // Windows: nine on the front, and one lit for each post, never more.
  const pane = (cx: number, base: number): P[] => {
    if (house.window === "round") return Array.from({ length: 20 }, (_, i) => [cx + 8 * Math.cos((i * Math.PI) / 10), base + 9 + 8 * Math.sin((i * Math.PI) / 10), 0]);
    const [w, h] = house.window === "tall" ? [5.5, 21] : house.window === "arched" ? [7, 12] : [8, 16];
    if (house.window === "arched") return [[cx - w, base, 0], ...arc(cx, base + h, w, 7, 0), [cx + w, base, 0]];
    return [[cx - w, base, 0], [cx + w, base, 0], [cx + w, base + h, 0], [cx - w, base + h, 0]];
  };
  const spots = [[60, 88], [24, 60], [96, 60], [24, 88], [96, 88], [60, 60], [24, 26], [96, 26]] as const;
  const doorWidth = house.door === "double" ? 15 : 9;
  const door: P[] = house.door === "arch" ? [[W / 2 - 10, 0, 0], ...arc(W / 2, 24, 10, 10, 0), [W / 2 + 10, 0, 0]] : [[W / 2 - doorWidth, 0, 0], [W / 2 + doorWidth, 0, 0], [W / 2 + doorWidth, 34, 0], [W / 2 - doorWidth, 34, 0]];
  const leaf = "#7d8a70";
  const bush = (x: number, y: number, z: number, r: number, key: string) => {
    const [cx, cy] = at([x, y, z]);
    return <g key={key}><circle cx={cx} cy={cy - r * 0.6} r={r} fill="#4c5744" /><circle cx={cx - r * 0.35} cy={cy - r} r={r * 0.6} fill={leaf} /></g>;
  };
  const garden: P[] = house.roof === "steps" ? [[8, H, 6], [W - 9, H, 6], [26, H + 22, 27], [W - 27, H + 22, 27]] : [[22, H, 20], [52, H, 48], [86, H, 24], [100, H, 56]];

  return (
    <svg viewBox={air ? "-14 -176 190 196" : "-16 -186 202 214"} className="block h-auto w-full" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <polygon points={d([[-10, 0, -14], [W + 12, 0, -14], [W + 12, 0, D + 8], [-10, 0, D + 8]])} fill="#1a1c21" stroke="#2a2d34" strokeWidth="0.8" />
      {face([[W, 0, 0], [W, 0, D], [W, H, D], [W, H, 0]], stone.side, "side")}
      {face([[0, 0, 0], [W, 0, 0], [W, H, 0], [0, H, 0]], stone.front, "front")}
      {roof}
      {/* The edge the light touches. */}
      <polyline points={d([[0, 0, 0], [0, H, 0]])} fill="none" stroke={NIGHT_COLORS.ink} strokeOpacity="0.5" strokeWidth="1" />
      {spots.map(([x, y], i) => (
        <polygon key={i} points={d(pane(x, y))} fill={i < posts ? NIGHT_COLORS.gold : "#101216"} stroke={stone.side} strokeWidth="1.4" />
      ))}
      <polygon points={d(door)} fill="#101216" stroke={yours ? NIGHT_COLORS.gold : stone.top} strokeWidth={yours ? 2 : 1.4} />
      {house.door === "double" ? <polyline points={d([[W / 2, 0, 0], [W / 2, 34, 0]])} stroke={stone.top} strokeWidth="1" /> : null}
      {extras.includes("awning") ? <polygon points={d([[W / 2 - 24, 48, 0], [W / 2 + 24, 48, 0], [W / 2 + 27, 39, -13], [W / 2 - 27, 39, -13]])} fill={stone.top} stroke="#0a0b0d" strokeWidth="0.6" /> : null}
      {extras.includes("lamps") ? [W / 2 - 24, W / 2 + 24].map((x) => {
        const [cx, cy] = at([x, 30, -2]);
        return <g key={x}><rect x={cx - 1.6} y={cy - 5} width="3.2" height="9" rx="1.2" fill={NIGHT_COLORS.ink} /><path d={`M${cx - 4} ${cy - 6}h8`} stroke={stone.top} strokeWidth="1.6" strokeLinecap="round" /></g>;
      }) : null}
      {extras.includes("planters") ? [12, W - 12].map((x) => bush(x, 3, -7, 7, `p${x}`)) : null}
      {extras.includes("garden") ? garden.map(([x, y, z], i) => bush(x, y, z, 6 + (i % 2) * 2, `g${i}`)) : null}
    </svg>
  );
}
