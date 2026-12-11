import { cn } from "@/lib/cn";
import { polar, round } from "@/lib/design/meridian-geometry";

/**
 * The environment behind the console: a fixed, quiet ground the translucent
 * panels reveal. Light pools from the top-left (the light source), and faint
 * architectural line-work is drawn from the Meridian's own construction: its
 * 48-unit grid, concentric rings around one centre, the cardinal axes, the
 * diagonal to the node at -135 degrees, and a ring of ticks. Purely
 * decorative and static; hidden from assistive technology.
 */

const W = 1440;
const H = 960;
/** The construction's centre, placed so the node at -135° sits near the light at the top-left. */
const CX = 576;
const CY = 432;
const GRID = 48;
const RINGS = [144, 288, 432, 576, 720, 864];
const TICK_RING = 432;
const NODE_RING = 288;

function lineWork() {
  const grid: string[] = [];
  for (let x = GRID; x < W; x += GRID) grid.push(`M${x} 0V${H}`);
  for (let y = GRID; y < H; y += GRID) grid.push(`M0 ${y}H${W}`);
  const ticks: string[] = [];
  for (let i = 0; i < 48; i++) {
    const deg = i * 7.5;
    const cardinal = i % 12 === 0;
    const major = i % 4 === 0;
    const [x1, y1] = polar(TICK_RING - (cardinal ? 22 : major ? 14 : 8), deg, 0);
    const [x2, y2] = polar(TICK_RING + (cardinal ? 22 : major ? 14 : 8), deg, 0);
    ticks.push(`M${round(CX + x1)} ${round(CY + y1)}L${round(CX + x2)} ${round(CY + y2)}`);
  }
  const [nx, ny] = polar(NODE_RING, -135, 0);
  const reach = 1400;
  const [dx, dy] = polar(reach, -135, 0);
  return {
    grid: grid.join(""),
    ticks: ticks.join(""),
    axes: `M0 ${CY}H${W}M${CX} 0V${H}M${round(CX - dx)} ${round(CY - dy)}L${round(CX + dx)} ${round(CY + dy)}`,
    node: [round(CX + nx), round(CY + ny)] as const,
  };
}

const LINES = lineWork();

export function ConsoleEnvironment({ position = "fixed", className }: { position?: "fixed" | "absolute"; className?: string }) {
  return (
    <div aria-hidden="true" data-environment className={cn("dna-environment pointer-events-none inset-0 -z-10 overflow-hidden", position, className)}>
      <svg className="dna-environment-lines absolute inset-0 size-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMinYMin slice" fill="none">
        <g stroke="#8f887c" strokeWidth={1} vectorEffect="non-scaling-stroke">
          <path d={LINES.grid} strokeOpacity={0.28} vectorEffect="non-scaling-stroke" />
          <path d={LINES.axes} strokeOpacity={0.7} vectorEffect="non-scaling-stroke" />
          {RINGS.map((r) => (
            <circle key={r} cx={CX} cy={CY} r={r} strokeOpacity={r === TICK_RING ? 1 : 0.6} vectorEffect="non-scaling-stroke" />
          ))}
          <path d={LINES.ticks} strokeOpacity={0.9} vectorEffect="non-scaling-stroke" />
          <circle cx={CX} cy={CY} r={5} fill="#8f887c" stroke="none" />
          <circle cx={LINES.node[0]} cy={LINES.node[1]} r={12} vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
    </div>
  );
}
