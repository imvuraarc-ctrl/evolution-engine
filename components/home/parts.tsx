import Link from "next/link";
import { Meridian } from "@/components/console/meridian";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { CONFIDENCE_LABELS, type Confidence } from "@/lib/domain/engine";

/**
 * Shared parts of Home (ported from /design-preview/home). Human posts carry
 * a gold hairline; the engine's cards a static machine hairline and the
 * "Engine" label: an engine card never looks like a human post.
 */

export const humanEdge = "shadow-[inset_2px_0_0_var(--color-dna-gold),inset_0_0_0_1px_var(--color-dna-line-faint)]";
export const machineEdge = "shadow-[inset_2px_0_0_var(--color-dna-sapphire),inset_0_0_0_1px_var(--color-dna-line-faint)]";

/** "Private · this machine": the default, a shape and a word. */
export function PrivateChip() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-dna-tag px-2 py-0.5 text-dna-xs text-dna-titanium ring-1 ring-dna-line-strong ring-inset">
      <Icon name="shield" className="size-3.5" />
      Private · this machine
    </span>
  );
}

export function WhyLine({ why }: { why: string }) {
  return (
    <details className="group mt-3 text-dna-xs text-dna-titanium">
      <summary className="w-fit cursor-pointer rounded-dna-tag underline decoration-dna-line-strong underline-offset-[3px] hover:text-dna-ivory">
        Why am I seeing this?
      </summary>
      <p className="mt-1.5 text-dna-titanium">{why}</p>
    </details>
  );
}

const CONFIDENCE_DETAIL: Record<Confidence, { steps: number; detail: string }> = {
  tentative: { steps: 1, detail: "a hunch from little evidence" },
  fairly: { steps: 2, detail: "seen in several places" },
  sure: { steps: 3, detail: "from your own deadlines or words" },
};

export function ConfidenceGauge({ level }: { level: Confidence }) {
  const c = CONFIDENCE_DETAIL[level];
  return (
    <span className="inline-flex items-center gap-2 text-dna-xs text-dna-titanium">
      <span aria-hidden className="flex gap-0.5">
        {[1, 2, 3].map((step) => (
          <span key={step} className={cn("h-2 w-3 rounded-[1px]", step <= c.steps ? "bg-dna-ivory" : "ring-1 ring-dna-line-strong ring-inset")} />
        ))}
      </span>
      <span>
        How sure: <span className="font-medium text-dna-ivory">{CONFIDENCE_LABELS[level]}</span> · {c.detail}
      </span>
    </span>
  );
}

/** The engine's voice: graphite, machine hairline, "Engine" label; never a person, never exclamation marks. */
export function EngineLabel({ when, kind }: { when: string; kind: string }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-dna-xs">
      <Meridian size={14} ticks={false} />
      <span className="font-semibold tracking-wide text-dna-ivory uppercase">Engine</span>
      <span className="text-dna-titanium">
        · {kind} · {when}
      </span>
    </span>
  );
}

export type SourceLink = { label: string; kind: string; href: string | null };

export function Sources({ title = "Why: drawn from", sources }: { title?: string; sources: SourceLink[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="mt-3 rounded-dna-control bg-dna-base/50 p-3 ring-1 ring-dna-line-faint ring-inset">
      <p className="text-dna-xs font-semibold text-dna-titanium">{title}</p>
      <ul className="mt-1.5 flex flex-col gap-1">
        {sources.map((s, index) => (
          <li key={`${s.kind}-${index}`} className="text-dna-xs">
            {s.href ? (
              <Link href={s.href} className="text-dna-ivory underline decoration-dna-line-strong underline-offset-[3px] hover:decoration-dna-ivory">
                {s.label}
              </Link>
            ) : (
              <span className="text-dna-ivory">{s.label}</span>
            )}
            <span className="text-dna-titanium"> · {s.kind}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
