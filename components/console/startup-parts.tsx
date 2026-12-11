import { cn } from "@/lib/cn";
import { meridianTicks, polar } from "@/lib/design/meridian-geometry";

/**
 * The start-up ritual's visuals, shared by the real ritual
 * (components/console/startup-ritual.tsx) and the design preview's demo.
 */

export type StartupCheckView = { label: string; result: string; ok: boolean; help?: string };

/** The check results in the dot-matrix voice, then the headline. */
export function StartupResults({ checks, animate }: { checks: StartupCheckView[]; animate: boolean }) {
  const failures = checks.filter((c) => !c.ok).length;
  const ready = failures === 0;
  return (
    <ul aria-live="polite" className="flex w-full max-w-72 flex-col gap-1.5">
      {checks.map((check, i) => (
        <li
          key={check.label}
          className={cn("flex flex-col", animate ? "dna-assemble-in" : "")}
          style={animate ? { animationDelay: `${320 + i * 180}ms` } : undefined}
        >
          <span className="dna-dot flex items-baseline justify-between gap-3 text-[0.875rem] leading-5">
            <span className="text-dna-titanium">{check.label}</span>
            <span className={check.ok ? "text-dna-ivory" : "text-dna-oxide"}>
              {check.ok ? "" : "× "}
              {check.result}
            </span>
          </span>
        </li>
      ))}
      <li
        className={cn("mt-2 flex flex-col gap-2", animate ? "dna-assemble-in" : "")}
        style={animate ? { animationDelay: `${320 + checks.length * 180}ms` } : undefined}
      >
        <span data-headline className={cn("dna-dot text-center text-[1.125rem] leading-6", ready ? "text-dna-ivory" : "text-dna-amber")}>
          {ready ? "Ready" : failures === 1 ? "Ready, with one problem" : `Ready, with ${failures} problems`}
        </span>
        {checks
          .filter((c) => c.help)
          .map((c) => (
            <span key={c.label} className="text-center text-dna-xs text-dna-oxide">
              {c.help}
            </span>
          ))}
      </li>
    </ul>
  );
}

/** The Meridian built from its parts: ring and centre, ticks one by one, then the node arrives. */
export function AssemblingMeridian({ animate }: { animate: boolean }) {
  const [nx, ny] = polar(16, -135);
  return (
    <svg width={112} height={112} viewBox="0 0 48 48" fill="none" aria-hidden>
      <g className={animate ? "dna-assemble-ring" : undefined}>
        <circle cx={24} cy={24} r={16} stroke="var(--color-dna-ivory)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <circle cx={24} cy={24} r={1.75} fill="var(--color-dna-ivory)" />
      </g>
      {meridianTicks().map((tick, i) => (
        <line
          key={i}
          x1={tick.x1}
          y1={tick.y1}
          x2={tick.x2}
          y2={tick.y2}
          stroke="var(--color-dna-titanium)"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          strokeOpacity={tick.cardinal ? 0.9 : 0.55}
          className={animate ? "dna-assemble-in" : undefined}
          style={animate ? { animationDelay: `${180 + i * 30}ms` } : undefined}
        />
      ))}
      <g className={animate ? "dna-assemble-node" : undefined}>
        <circle cx={nx} cy={ny} r={3.5} fill="var(--color-dna-ivory)" stroke="var(--color-dna-base)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}
