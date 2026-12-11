"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { Meridian } from "@/components/console/meridian";

/**
 * Motion examples. Nothing here calls the server: the "agent run" is a
 * local simulation, labelled as such. Every animation stops in reduced
 * motion (the system setting, or the switch below).
 */
export function MotionDemo() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [simulateReduced, setSimulateReduced] = useState(false);
  const [systemReduced, setSystemReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const root = rootRef.current?.closest<HTMLElement>(".dna");
    if (!root) return;
    if (simulateReduced) root.dataset.reducedMotion = "true";
    else delete root.dataset.reducedMotion;
    return () => {
      delete root.dataset.reducedMotion;
    };
  }, [simulateReduced]);

  const reduced = systemReduced || simulateReduced;

  return (
    <div ref={rootRef} className="grid gap-4 md:grid-cols-3">
      <article className="dna-surface-raised flex flex-col gap-4 rounded-dna-card p-6">
        <p className="dna-eyebrow">Response · 120–200ms</p>
        <p className="text-dna-xs text-dna-titanium">
          Hover lightens a button through an overlay&apos;s opacity (160ms); pressing moves it 1px (120ms). It tells you the
          control heard you.
        </p>
        <div className="mt-auto flex flex-wrap gap-3">
          <button type="button" className="dna-btn dna-btn-secondary">
            Hover or press
          </button>
        </div>
      </article>

      <article className="dna-surface-raised flex flex-col gap-4 rounded-dna-card p-6">
        <p className="dna-eyebrow">Spatial · 300–500ms</p>
        <p className="text-dna-xs text-dna-titanium">
          A panel slides in from the edge it belongs to (400ms, transform and opacity), so you see where it came from.
        </p>
        <div className="relative mt-auto h-24 overflow-hidden rounded-dna-control ring-1 ring-dna-line-faint ring-inset">
          <div
            className={cn(
              "dna-surface-overlay absolute inset-y-2 right-2 flex w-3/5 items-center rounded-dna-control px-3 text-dna-xs text-dna-ivory transition-[transform,opacity] duration-400 ease-dna",
              panelOpen ? "translate-x-0 opacity-100" : "translate-x-[110%] opacity-0",
            )}
            aria-hidden={!panelOpen}
          >
            Details panel
          </div>
        </div>
        <button type="button" className="dna-btn dna-btn-secondary w-fit" aria-pressed={panelOpen} onClick={() => setPanelOpen((v) => !v)}>
          {panelOpen ? "Close panel" : "Open panel"}
        </button>
      </article>

      <article className="dna-surface-raised flex flex-col gap-4 rounded-dna-card p-6">
        <p className="dna-eyebrow">Live work · ambient</p>
        <p className="text-dna-xs text-dna-titanium">
          While an agent run is in progress the node turns sapphire, orbits (8s) and pulses (2.4s). It stops the moment work
          stops. <span className="text-dna-ivory">Simulated here: no AI is called.</span>
        </p>
        <div className="mt-auto flex items-center gap-4">
          <Meridian size={56} ring="solid" ringTone={running ? "ivory" : "titanium"} live={running} label={running ? "Agent run in progress" : "Idle"} />
          <p className={cn("text-dna-xs font-medium", running ? "text-dna-sapphire" : "text-dna-titanium")} role="status">
            {running ? "Running" : "Idle: nothing is running"}
          </p>
        </div>
        <button type="button" className="dna-btn dna-btn-secondary w-fit" aria-pressed={running} onClick={() => setRunning((v) => !v)}>
          {running ? "Stop the simulation" : "Simulate a run"}
        </button>
      </article>

      <div className="flex flex-col gap-2 md:col-span-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="inline-flex cursor-pointer items-center gap-3 text-dna-xs text-dna-ivory">
          <input
            type="checkbox"
            checked={simulateReduced}
            onChange={(event) => setSimulateReduced(event.target.checked)}
            className="size-5 cursor-pointer appearance-none rounded-[4px] bg-center bg-no-repeat ring-1 ring-dna-line-strong ring-inset transition-opacity duration-150 checked:bg-dna-ivory checked:bg-[url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22%3E%3Cpath d=%22M5.5 10.5l3 3 6-7%22 fill=%22none%22 stroke=%22%230d0e11%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E')] checked:ring-dna-ivory"
          />
          Simulate reduced motion
        </label>
        <p className="text-dna-xs text-dna-titanium" role="status">
          {reduced
            ? "Reduced motion is on: every animation shows its end state at once. The live node stays still and the word “Running” carries the meaning."
            : "Reduced motion is off. Your system setting is respected automatically."}
        </p>
      </div>
    </div>
  );
}
