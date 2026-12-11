"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { polar } from "./meridian";

/**
 * The start-up ritual, as a playable demo. On first load per browser
 * session (rollout) the Meridian assembles while the app runs the checks it
 * can really perform; here the results are SAMPLES and nothing is checked.
 *
 * About one second; a click or any key skips to the end; instant under
 * reduced motion; a failed check is stated plainly and the app carries on.
 * No sound.
 */

type Check = { label: string; result: string; ok: boolean; help?: string };

const PASSING: Check[] = [
  { label: "Database", result: "OK", ok: true },
  { label: "AI provider", result: "Local model", ok: true },
  { label: "Local model", result: "Answers", ok: true },
];

const WITH_FAILURE: Check[] = [
  PASSING[0],
  PASSING[1],
  {
    label: "Local model",
    result: "No answer",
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
  const ready = !checks.some((c) => !c.ok);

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
                <span className={cn("dna-dot text-center text-[1.125rem] leading-6", ready ? "text-dna-ivory" : "text-dna-amber")}>
                  {ready ? "Ready" : "Ready, with one problem"}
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

/** The Meridian built from its parts: ring and centre, ticks one by one, then the node arrives. */
function AssemblingMeridian({ animate }: { animate: boolean }) {
  const [nx, ny] = polar(16, -135);
  return (
    <svg width={112} height={112} viewBox="0 0 48 48" fill="none" aria-hidden>
      <g className={animate ? "dna-assemble-ring" : undefined}>
        <circle cx={24} cy={24} r={16} stroke="var(--color-dna-ivory)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <circle cx={24} cy={24} r={1.75} fill="var(--color-dna-ivory)" />
      </g>
      {Array.from({ length: 12 }, (_, i) => {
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
            stroke="var(--color-dna-titanium)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            strokeOpacity={cardinal ? 0.9 : 0.55}
            className={animate ? "dna-assemble-in" : undefined}
            style={animate ? { animationDelay: `${180 + i * 30}ms` } : undefined}
          />
        );
      })}
      <g className={animate ? "dna-assemble-node" : undefined}>
        <circle cx={nx} cy={ny} r={3.5} fill="var(--color-dna-ivory)" stroke="var(--color-dna-base)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}
