"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { AssemblingMeridian, StartupResults, type StartupCheckView } from "@/components/console/startup-parts";

/**
 * The start-up ritual, as a playable demo. On first load per browser
 * session (rollout) the Meridian assembles while the app runs the checks it
 * can really perform; here the results are SAMPLES and nothing is checked.
 *
 * About one second; a click or any key skips to the end; instant under
 * reduced motion; a failed check is stated plainly and the app carries on.
 * No sound.
 */

type Check = StartupCheckView;

const PASSING: Check[] = [
  { label: "Database", result: "OK", ok: true },
  { label: "AI provider", result: "Local model", ok: true },
  { label: "Local model", result: "Ready", ok: true },
];

const WITH_FAILURE: Check[] = [
  PASSING[0],
  PASSING[1],
  {
    label: "Local model",
    result: "Offline",
    ok: false,
    help: "The local model did not answer. Start Ollama, then open the Evolution Lab again. Everything else works.",
  },
];

/** How long the assembly takes; the checks themselves set the real length in rollout. */
const DURATION_MS = 1000;

function reducedMotion(element: HTMLElement | null) {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    element?.closest<HTMLElement>(".dna")?.dataset.reducedMotion === "true"
  );
}

export function StartupDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const [failure, setFailure] = useState(false);
  const checks = failure ? WITH_FAILURE : PASSING;

  const play = () => {
    if (reducedMotion(stageRef.current)) {
      setPhase("done");
      return;
    }
    setRun((n) => n + 1);
    setPhase("playing");
  };

  useEffect(() => {
    if (phase !== "playing") return;
    const skip = () => setPhase("done");
    const timer = window.setTimeout(skip, DURATION_MS + 200);
    window.addEventListener("keydown", skip, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", skip);
    };
  }, [phase, run]);

  const animate = phase === "playing";

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={stageRef}
        role="group"
        aria-label="Start-up ritual demo (sample results)"
        onClick={() => phase === "playing" && setPhase("done")}
        className={cn(
          "dna-display relative flex min-h-80 flex-col items-center justify-center gap-6 overflow-hidden p-8",
          animate ? "cursor-pointer" : "",
        )}
      >
        {phase === "idle" ? (
          <p className="max-w-sm text-center text-dna-sm text-dna-titanium">
            Press <span className="text-dna-ivory">Play start-up</span> to see the first moment of a session.
          </p>
        ) : (
          <>
            <AssemblingMeridian key={run} animate={animate} />
            <StartupResults checks={checks} animate={animate} />
          </>
        )}
        <span className="absolute top-3 left-3 rounded-dna-tag px-2 py-0.5 text-dna-xs font-medium text-dna-ivory ring-1 ring-dna-line-strong ring-inset">
          Sample results: this preview runs no checks
        </span>
        {animate ? <span className="absolute right-3 bottom-3 text-dna-xs text-dna-titanium">Click or press any key to skip</span> : null}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={play} className="dna-btn dna-btn-secondary">
          {phase === "idle" ? "Play start-up" : "Play again"}
        </button>
        <label className="flex items-center gap-2 text-dna-xs text-dna-titanium">
          <input
            type="checkbox"
            checked={failure}
            onChange={(event) => setFailure(event.target.checked)}
            className="size-5 cursor-pointer appearance-none rounded-[4px] bg-center bg-no-repeat ring-1 ring-dna-line-strong ring-inset transition-opacity duration-150 checked:bg-dna-ivory checked:bg-[url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22%3E%3Cpath d=%22M5.5 10.5l3 3 6-7%22 fill=%22none%22 stroke=%22%230d0e11%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E')] checked:ring-dna-ivory"
          />
          Show a failed check
        </label>
        <span className="text-dna-xs text-dna-titanium-dim">About one second. Instant with reduced motion. No sound.</span>
      </div>
    </div>
  );
}
