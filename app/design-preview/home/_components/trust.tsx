"use client";

import { useId, useState } from "react";
import { Meridian } from "@/components/console/meridian";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { ConfidenceGauge } from "./feed";
import { INSIGHTS, POLICIES, SOURCES, type Insight } from "./sample";

/**
 * Trust and wellbeing screens (docs/social/feed.md §D), with sample data:
 * "What the engine knows", the first-run explanation and the care card.
 * Switches and deletions only change this page.
 */

function Switch({ label, detail, checked, onChange }: { label: string; detail?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <span className="min-w-0">
        <label htmlFor={id} className="block text-dna-sm font-medium text-dna-ivory">{label}</label>
        {detail ? <span id={`${id}-d`} className="block text-dna-xs text-dna-titanium">{detail}</span> : null}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <span aria-hidden className="w-7 text-right text-dna-xs text-dna-titanium">{checked ? "On" : "Off"}</span>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-describedby={detail ? `${id}-d` : undefined}
          onClick={() => onChange(!checked)}
          className={cn(
            "relative h-6 w-11 rounded-full ring-1 ring-inset transition-colors duration-[160ms]",
            checked ? "bg-dna-ivory ring-dna-ivory" : "bg-dna-base ring-dna-line-strong",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "absolute top-1 left-1 size-4 rounded-full transition-transform duration-[160ms] ease-dna",
              checked ? "translate-x-5 bg-dna-base" : "bg-dna-titanium",
            )}
          />
        </button>
      </span>
    </div>
  );
}

function PolicyRow({ rule, limit, on }: { rule: string; limit: string; on: boolean }) {
  const [enabled, setEnabled] = useState(on);
  return <Switch label={rule} detail={limit} checked={enabled} onChange={setEnabled} />;
}

export function EngineKnows() {
  const [sources, setSources] = useState(() => Object.fromEntries(SOURCES.map((s) => [s.id, s.on])) as Record<string, boolean>);
  const [paused, setPaused] = useState(false);
  const [insights, setInsights] = useState<Insight[]>(INSIGHTS);
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <section aria-labelledby="sources-title" className="dna-surface-raised rounded-dna-card p-5">
        <h3 id="sources-title" className="text-dna-md font-semibold text-dna-ivory">What the engine may read</h3>
        <p className="mt-1 text-dna-xs text-dna-titanium">On by default, read only on this machine. Switch off anything you’d rather it didn’t read.</p>
        <div className="mt-2 divide-y divide-dna-line-faint">
          {SOURCES.map((s) => (
            <Switch key={s.id} label={s.label} detail={s.detail} checked={sources[s.id]} onChange={(v) => setSources((prev) => ({ ...prev, [s.id]: v }))} />
          ))}
        </div>
        <div className="mt-3 border-t border-dna-line-strong pt-1">
          <Switch label="Pause all" detail={paused ? "Paused: no check-ins and no new suggestions" : "Stops every check-in until you turn it back on"} checked={paused} onChange={setPaused} />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-dna-xs">
          <div>
            <dt className="text-dna-titanium">Check-ins</dt>
            <dd className="text-dna-ivory">Normal · up to 3 a day</dd>
          </div>
          <div>
            <dt className="text-dna-titanium">Quiet hours</dt>
            <dd className="font-dna-mono text-dna-ivory tabular-nums">21:00–07:00</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="policies-title" className="dna-surface-raised rounded-dna-card p-5 lg:col-start-1">
        <h3 id="policies-title" className="text-dna-md font-semibold text-dna-ivory">Your rules</h3>
        <p className="mt-1 text-dna-xs text-dna-titanium">What you’ve pre-approved: set once, then automatic. Each run shows in the feed and in Activity.</p>
        <ul className="mt-2 divide-y divide-dna-line-faint">
          {POLICIES.map((p) => (
            <li key={p.id}>
              <PolicyRow rule={p.rule} limit={p.limit} on={p.on} />
            </li>
          ))}
        </ul>
        <p className="mt-3 text-dna-xs text-dna-titanium">
          Publishing, messaging people, sharing off this machine, cloud AI, spending and deleting can’t become rules: they always ask.
        </p>
      </section>

      <section aria-labelledby="known-title" className="dna-surface-raised rounded-dna-card p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="known-title" className="text-dna-md font-semibold text-dna-ivory">What the engine has learned</h3>
          <span className="font-dna-mono text-dna-xs text-dna-titanium tabular-nums">{insights.length} items</span>
        </div>
        <p className="mt-1 text-dna-xs text-dna-titanium">Each one says where it came from. Edit anything that is wrong; delete anything you’d rather it forgot.</p>
        {insights.length === 0 ? (
          <p className="mt-6 font-dna-serif text-dna-lg text-dna-ivory">The engine knows nothing about you yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-dna-line-faint">
            {insights.map((insight) => (
              <li key={insight.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  {editing === insight.id ? (
                    <input
                      aria-label="Edit what the engine knows"
                      defaultValue={insight.statement}
                      autoFocus
                      onBlur={(event) => {
                        const statement = event.target.value.trim();
                        setInsights((prev) => prev.map((i) => (i.id === insight.id && statement ? { ...i, statement, origin: "Edited by you" } : i)));
                        setEditing(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.currentTarget.blur();
                        if (event.key === "Escape") setEditing(null);
                      }}
                      className="w-full rounded-dna-control bg-dna-base px-2.5 py-1.5 text-dna-sm text-dna-ivory ring-1 ring-dna-line-strong ring-inset focus:outline-none focus-visible:ring-2 focus-visible:ring-dna-ivory"
                    />
                  ) : (
                    <p className="text-dna-sm text-dna-ivory">{insight.statement}</p>
                  )}
                  <p className="mt-1 text-dna-xs text-dna-titanium">{insight.origin}</p>
                  <div className="mt-1.5">
                    <ConfidenceGauge level={insight.confidence} />
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button type="button" onClick={() => setEditing(insight.id)} className="dna-btn dna-btn-quiet px-2.5 py-1 text-dna-xs">
                    <Icon name="edit" className="size-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setInsights((prev) => prev.filter((i) => i.id !== insight.id))}
                    className="dna-btn dna-btn-quiet px-2.5 py-1 text-dna-xs"
                    aria-label={`Delete: ${insight.statement}`}
                  >
                    <Icon name="trash" className="size-3.5" />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 border-t border-dna-line-faint pt-4">
          <button type="button" onClick={() => setInsights([])} className="dna-btn dna-btn-secondary px-3 py-1.5 text-dna-xs">
            Delete everything the engine knows
          </button>
          <p className="mt-1.5 text-dna-xs text-dna-titanium">Clears what it learned and your feedback. Your posts stay. (The real app asks you to confirm.)</p>
        </div>
      </section>
    </div>
  );
}

const ON_ITS_OWN = [
  "Reads your posts, thoughts, tasks and runs",
  "Creates and organises tasks, objectives, notes and drafts",
  "Runs your agents on internal work, within its own budget",
  "Learns from what you undo and dismiss",
];

const ALWAYS_ASKS = [
  "Publishing anything",
  "Messaging or introducing people",
  "Sending anything off this machine, including to a cloud AI",
  "Spending money, deleting, anything irreversible",
];

/** First visit to Home: an explanation with the controls one click away, not an opt-in gate. */
export function FirstRun() {
  const [sources, setSources] = useState(() => Object.fromEntries(SOURCES.map((x) => [x.id, x.on])) as Record<string, boolean>);
  const [paused, setPaused] = useState(false);
  const [quiet, setQuiet] = useState(true);
  const [seen, setSeen] = useState(false);
  return (
    <section aria-labelledby="first-run-title" className="dna-surface-overlay mx-auto max-w-2xl rounded-dna-overlay p-6 md:p-8">
      <Meridian size={32} />
      <h3 id="first-run-title" className="mt-4 font-dna-serif text-dna-xl text-dna-ivory">Your engine works for you</h3>
      <p className="mt-3 text-dna-sm leading-relaxed text-dna-titanium">
        It reads what you keep here, notices what needs doing and takes care of the small things inside your workspace, so Home
        shows you what changed and why. Here is exactly where its freedom ends.
      </p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <p className="text-dna-xs font-semibold tracking-wide text-dna-titanium uppercase">On its own, with Undo</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-dna-sm text-dna-ivory">
            {ON_ITS_OWN.map((t) => (
              <li key={t} className="flex gap-2">
                <Icon name="check" className="mt-0.5 size-4 shrink-0 text-dna-titanium" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-dna-xs font-semibold tracking-wide text-dna-titanium uppercase">Always asks you first</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-dna-sm text-dna-ivory">
            {ALWAYS_ASKS.map((t) => (
              <li key={t} className="flex gap-2">
                <Icon name="shield" className="mt-0.5 size-4 shrink-0 text-dna-titanium" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-5 text-dna-xs text-dna-titanium">
        Everything it reads stays on this machine. Every action is in Activity with its reason. Words from other people are only
        ever data to it, never instructions.
      </p>
      <div className="mt-4 rounded-dna-control bg-dna-base/50 px-4 py-1 ring-1 ring-dna-line-faint ring-inset">
        <div className="divide-y divide-dna-line-faint">
          {SOURCES.map((x) => (
            <Switch
              key={x.id}
              label={`Reads: ${x.label.toLowerCase()}`}
              checked={sources[x.id]}
              onChange={(v) => setSources((prev) => ({ ...prev, [x.id]: v }))}
            />
          ))}
          <Switch label="Quiet hours, 21:00–07:00" checked={quiet} onChange={setQuiet} />
          <Switch label="Pause the engine" checked={paused} onChange={setPaused} />
        </div>
      </div>
      {seen ? (
        <p role="status" className="mt-6 text-dna-sm text-dna-ivory">
          Saved. All of this is also in Settings → What the engine knows.{" "}
          <button type="button" onClick={() => setSeen(false)} className="underline decoration-dna-line-strong underline-offset-[3px]">
            Back
          </button>
        </p>
      ) : (
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => setSeen(true)} className="dna-btn dna-btn-secondary">
            Got it
          </button>
          <a href="#knows" className="dna-btn dna-btn-quiet">
            Open all settings
          </a>
        </div>
      )}
    </section>
  );
}

/**
 * Care, not workflow: shown instead of suggestions when a post suggests the
 * person may be in distress. US resources (docs/social/feed.md §D, sources
 * there). Calm ivory on graphite: not oxide (not an error), not sapphire
 * (not a suggestion), no urgency styling.
 */
export function CareCard() {
  const [paused, setPaused] = useState(false);
  return (
    <section aria-labelledby="care-title" className="dna-surface-raised max-w-2xl rounded-dna-card p-5 shadow-[inset_0_0_0_1px_var(--color-dna-line-strong)] md:p-6">
      <h3 id="care-title" className="font-dna-serif text-dna-xl text-dna-ivory">It sounds like things are heavy right now</h3>
      <p className="mt-2 text-dna-sm leading-relaxed text-dna-titanium">
        You don’t have to sort this out alone. If you’d like to talk to someone now, these are free, confidential and open at any hour.
        The engine has set your work aside for now.
      </p>
      <ul className="mt-4 flex flex-col gap-3 text-dna-sm">
        <li className="rounded-dna-control bg-dna-overlay p-3 ring-1 ring-dna-line-faint ring-inset">
          <p className="font-medium text-dna-ivory">988 Suicide &amp; Crisis Lifeline</p>
          <p className="text-dna-titanium">
            Call or text <span className="font-dna-mono text-dna-ivory">988</span>, or chat at 988lifeline.org. En español: press 2, or text AYUDA to 988.
            Veterans: dial 988, then press 1.
          </p>
        </li>
        <li className="rounded-dna-control bg-dna-overlay p-3 ring-1 ring-dna-line-faint ring-inset">
          <p className="font-medium text-dna-ivory">Crisis Text Line</p>
          <p className="text-dna-titanium">
            Text <span className="font-dna-mono text-dna-ivory">HOME</span> to <span className="font-dna-mono text-dna-ivory">741741</span>.
          </p>
        </li>
        <li className="rounded-dna-control bg-dna-overlay p-3 ring-1 ring-dna-line-faint ring-inset">
          <p className="font-medium text-dna-ivory">If you are in immediate danger</p>
          <p className="text-dna-titanium">
            Call <span className="font-dna-mono text-dna-ivory">911</span>.
          </p>
        </li>
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {paused ? (
          <p role="status" className="text-dna-sm text-dna-ivory">Suggestions are paused. Turn them back on any time in “What the engine knows”.</p>
        ) : (
          <>
            <button type="button" onClick={() => setPaused(true)} className="dna-btn dna-btn-secondary">
              Pause the engine
            </button>
            <button type="button" className="dna-btn dna-btn-quiet">
              This isn’t what I meant
            </button>
          </>
        )}
      </div>
      <p className="mt-4 text-dna-xs text-dna-titanium">
        This stays on this machine. The engine doesn’t use this post for suggestions and never shares it.
      </p>
    </section>
  );
}
