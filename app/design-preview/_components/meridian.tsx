import type { ReactNode } from "react";
import type { AgentRole } from "@/lib/domain/agents";

/**
 * The Meridian: Evolution Engine's signature geometry. A precise ring with
 * tick marks, a centre point and one node on the ring, at the top-left by
 * default (where the light comes from). Construction on a 48-unit grid:
 * centre (24, 24), ring r16, 12 ticks between r19 and r21 (cardinals r18–r22),
 * node r3.5, centre point r1.75. Ticks are dropped below 32px.
 */

const C = 24;

export function polar(radius: number, degrees: number, centre = C): [number, number] {
  const rad = (degrees * Math.PI) / 180;
  return [centre + radius * Math.cos(rad), centre + radius * Math.sin(rad)];
}

/** SVG path of a clockwise arc from `from` to `to` degrees. */
export function arcPath(radius: number, from: number, to: number, centre = C): string {
  const [x0, y0] = polar(radius, from, centre);
  const [x1, y1] = polar(radius, to, centre);
  const large = to - from > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** Each role's node angle, so a role is recognisable before its label is read. */
export const ROLE_ANGLE: Record<AgentRole, number> = {
  coordinator: -135,
  architect: -90,
  researcher: -45,
  planner: 0,
  developer: 45,
  designer: 90,
  tester: 135,
  custom: 180,
};

const TONE = {
  ivory: "var(--color-dna-ivory)",
  titanium: "var(--color-dna-titanium)",
  dim: "var(--color-dna-titanium-dim)",
  sapphire: "var(--color-dna-sapphire)",
  amber: "var(--color-dna-amber)",
  /* On the ceramic body */
  graphite: "var(--color-dna-on-ceramic)",
  steel: "var(--color-dna-titanium-on-ceramic)",
} as const;

export type MeridianProps = {
  size?: number;
  /** Node angle in degrees (0 = 3 o'clock, -90 = 12 o'clock). */
  angle?: number;
  ring?: "solid" | "dashed" | "gap";
  ringTone?: keyof typeof TONE;
  node?: keyof typeof TONE | "none";
  ticks?: boolean;
  tickTone?: keyof typeof TONE;
  /** Live AI work: the node orbits and pulses (sapphire). Stops in reduced motion. */
  live?: boolean;
  /** Accessible name; without it the mark is decorative. */
  label?: string;
  children?: ReactNode;
  className?: string;
};

export function Meridian({
  size = 48,
  angle = -135,
  ring = "solid",
  ringTone = "ivory",
  node = "ivory",
  ticks,
  tickTone = "titanium",
  live = false,
  label,
  children,
  className,
}: MeridianProps) {
  const small = size <= 24;
  const showTicks = ticks ?? size >= 32;
  const stroke = size <= 32 ? 1.25 : 1.5;
  const nodeR = small ? 5.5 : 3.5;
  const nodeTone = live ? "sapphire" : node;
  const [nx, ny] = polar(16, angle);
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} {...a11y}>
      {showTicks
        ? Array.from({ length: 12 }, (_, i) => {
            const deg = i * 30 - 90;
            const cardinal = i % 3 === 0;
            const [x0, y0] = polar(cardinal ? 18.5 : 19.5, deg);
            const [x1, y1] = polar(cardinal ? 22 : 21, deg);
            return (
              <line
                key={i}
                x1={x0}
                y1={y0}
                x2={x1}
                y2={y1}
                stroke={TONE[tickTone]}
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
                opacity={cardinal ? 0.9 : 0.55}
              />
            );
          })
        : null}
      {ring === "gap" ? (
        <path
          d={arcPath(16, angle + 28, angle + 332)}
          stroke={TONE[ringTone]}
          strokeWidth={stroke}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
        />
      ) : (
        <circle
          cx={C}
          cy={C}
          r={16}
          stroke={TONE[ringTone]}
          strokeWidth={stroke}
          vectorEffect="non-scaling-stroke"
          strokeDasharray={ring === "dashed" ? "3 4" : undefined}
        />
      )}
      <circle cx={C} cy={C} r={small ? 2.5 : 1.75} fill={TONE[ringTone]} />
      {children}
      {nodeTone !== "none" ? (
        <g className={live ? "dna-live-orbit" : undefined}>
          {live ? <circle cx={nx} cy={ny} r={nodeR + 3.5} fill={TONE.sapphire} opacity={0.22} className="dna-live-pulse" /> : null}
          <circle cx={nx} cy={ny} r={nodeR} fill={TONE[nodeTone]} stroke="var(--color-dna-base)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        </g>
      ) : null}
    </svg>
  );
}
