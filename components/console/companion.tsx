"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Meridian } from "./meridian";

/**
 * The Companion Module: a small, always-present status display at the foot
 * of the navigation rail, a smoked-polymer window set into the ceramic body.
 * Its words use the dot-matrix voice (the only place besides the start-up
 * ritual). Every value has a plain sentence for screen readers, and a value
 * the app does not have is left out, never filled with a placeholder.
 *
 * It only draws what it is given. The console frame passes real data
 * (components/console/live-companion.tsx); the design preview passes labelled
 * samples with `sample`.
 */

export type CompanionState = {
  /** A run in progress right now, if any (real: the agent run table). */
  running?: { agent: string; elapsed: string } | null;
  /** The last AI call's context usage (real: its budget diagnostics). */
  context?: { input: number; window: number } | null;
  /** Today's token use against the daily budget (real: the usage table). */
  budget?: { used: number; limit: number } | null;
  /** The configured model and, only where the app can check it, whether it answers. */
  model?: { name: string; reachable?: boolean } | null;
};

const fmt = (n: number) => n.toLocaleString("en-US");

function MiniBar({ value, max }: { value: number; max: number }) {
  const ratio = Math.min(1, value / max);
  const tone = ratio >= 1 ? "bg-dna-oxide" : ratio >= 0.8 ? "bg-dna-amber" : "bg-dna-ivory";
  return (
    <span aria-hidden className="relative block h-1 w-full overflow-hidden rounded-full bg-dna-line-strong/50">
      <span className={cn("absolute inset-y-0 left-0 rounded-full", tone)} style={{ width: `${Math.max(2, ratio * 100)}%` }} />
    </span>
  );
}

function Row({ label, value, spoken, children }: { label: string; value: string; spoken: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <dt className="sr-only">{label}</dt>
      <dd className="flex flex-col gap-1.5">
        <span aria-hidden className="dna-dot flex flex-wrap items-baseline justify-between gap-x-2 text-[0.875rem] leading-5">
          <span className="text-dna-titanium">{label}</span>
          <span className="ml-auto text-dna-ivory">{value}</span>
        </span>
        <span className="sr-only">{spoken}</span>
        {children}
      </dd>
    </div>
  );
}

export function CompanionModule({
  state,
  sample = false,
  compact = false,
  defaultOpen = true,
}: {
  state: CompanionState;
  /** Shows the "sample data" note (the design preview only). */
  sample?: boolean;
  /** Narrow screens: a one-line pill in the top bar that opens the details. */
  compact?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen && !compact);
  const id = useId();
  const working = Boolean(state.running);
  const headline = working ? "Working" : "Ready";

  return (
    <section
      aria-label="Companion: what the app is doing"
      className="dna-polymer flex w-full flex-col rounded-dna-card"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-3 rounded-dna-card px-3 py-2.5 text-left"
      >
        <Meridian size={28} ticks={false} live={working} ringTone="titanium" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span aria-hidden className={cn("dna-dot text-[1rem] leading-5", working ? "text-dna-sapphire" : "text-dna-ivory")}>
            {headline}
          </span>
          {working && state.running ? (
            <span aria-hidden className="dna-dot flex flex-wrap gap-x-2 text-[0.875rem] leading-5 text-dna-titanium">
              <span>{state.running.agent}</span>
              <span className="text-dna-ivory">{state.running.elapsed}</span>
            </span>
          ) : null}
          <span className="sr-only">
            {working && state.running
              ? `Working: ${state.running.agent} has been running for ${state.running.elapsed}.`
              : "Ready: nothing is running."}
          </span>
        </span>
        <svg
          viewBox="0 0 16 16"
          aria-hidden
          className={cn("size-4 shrink-0 text-dna-titanium transition-transform duration-150", open ? "rotate-180" : "")}
        >
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="sr-only">{open ? "Hide details" : "Show details"}</span>
      </button>

      <div id={id} hidden={!open} className="px-3 pt-1 pb-3">
        <dl className="flex flex-col gap-3 border-t border-dna-line-faint pt-3">
          {state.context ? (
            <Row
              label="Context"
              value={`${fmt(state.context.input)}/${fmt(state.context.window)}`}
              spoken={`Last AI call used ${fmt(state.context.input)} of ${fmt(state.context.window)} context tokens.`}
            >
              <MiniBar value={state.context.input} max={state.context.window} />
            </Row>
          ) : null}
          {state.budget ? (
            <Row
              label="Today"
              value={fmt(state.budget.used)}
              spoken={`Today ${fmt(state.budget.used)} of ${fmt(state.budget.limit)} daily tokens are used.`}
            >
              <MiniBar value={state.budget.used} max={state.budget.limit} />
              <span aria-hidden className="dna-figure text-right text-[0.75rem] leading-4 text-dna-titanium">
                of {fmt(state.budget.limit)}
              </span>
            </Row>
          ) : null}
          {state.model ? (
            <Row
              label="Model"
              value={state.model.reachable === undefined ? state.model.name : state.model.reachable ? "Ready" : "Offline"}
              spoken={
                state.model.reachable === undefined
                  ? `Model: ${state.model.name}.`
                  : `Model ${state.model.name} is ${state.model.reachable ? "ready: it answered the start-up check" : "offline: it did not answer the start-up check"}.`
              }
            />
          ) : null}
        </dl>
        {sample ? <p className="mt-3 text-[0.75rem] leading-4 text-dna-titanium">Sample data, not from your workspace</p> : null}
      </div>
    </section>
  );
}
