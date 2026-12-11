import { CURRENT_PHASE, roadmapPhases } from "@/lib/navigation";

/** Where the roadmap stands, as one quiet line on the ceramic body. */
export function PhaseCard() {
  const phase = roadmapPhases[CURRENT_PHASE];
  return (
    <p className="px-2 text-dna-xs text-dna-titanium-on-ceramic">
      Phase <span className="dna-figure text-dna-on-ceramic">{phase.id}</span> of{" "}
      <span className="dna-figure">{roadmapPhases.length - 1}</span>: {phase.name}
    </p>
  );
}
