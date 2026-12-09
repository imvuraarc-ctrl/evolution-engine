import { CURRENT_PHASE, roadmapPhases } from "@/lib/navigation";

/** "Your evolution starts here" card, now showing real roadmap progress. */
export function PhaseCard() {
  const phase = roadmapPhases[CURRENT_PHASE];
  const total = roadmapPhases.length;
  const progress = Math.round(((CURRENT_PHASE + 1) / total) * 100);

  return (
    <div className="rounded-2xl bg-accent-soft p-4 ring-1 ring-inset ring-accent/10">
      <p className="text-sm font-semibold text-ink">Your evolution starts here.</p>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
        Phase {phase.id} of {total - 1}: {phase.name}. {phase.summary}.
      </p>
      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-accent-muted"
        role="progressbar"
        aria-label="Roadmap progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
