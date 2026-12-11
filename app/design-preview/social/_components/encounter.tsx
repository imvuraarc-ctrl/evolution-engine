"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { ENCOUNTER } from "./sample";

/**
 * An Encounter: engines met first; the people decide. Nothing about the other
 * person is shown until both say yes. "Simulate their answer" stands in for
 * the other person, because this is a preview.
 */

type Side = "waiting" | "yes" | "no";
const STEPS = ["Engines found a match", "You decide", "They decide", "Introduced"] as const;

export function EncounterPreview() {
  const [you, setYou] = useState<Side>("waiting");
  const [them, setThem] = useState<Side>("waiting");
  const [why, setWhy] = useState(false);
  const introduced = you === "yes" && them === "yes";
  const ended = you === "no" || them === "no";
  const reached = introduced ? 4 : you === "yes" ? 3 : 2;

  const status = introduced
    ? "Introduced: you can now see each other’s Rooms and a message thread is open."
    : you === "no"
      ? "You said not now. This match will not be suggested again, and they will only see that it expired."
      : them === "no"
        ? "This introduction expired. They will not be suggested to you again."
        : you === "yes"
          ? "You said yes. Waiting for them: nothing about you is shown until they say yes too."
          : "Waiting for you. Nothing about either of you has been shared yet.";

  return (
    <div className="dna-surface-raised flex flex-col gap-6 rounded-dna-card p-6 md:p-8">
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Introduction steps">
        {STEPS.map((label, i) => {
          const done = !ended && i + 1 < reached + (introduced ? 1 : 0);
          const current = !ended && i + 1 === reached && !introduced;
          return (
            <li key={label} className="flex items-center gap-2 text-dna-xs" aria-current={current ? "step" : undefined}>
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full ring-1 ring-inset",
                  done ? "bg-dna-ivory ring-dna-ivory" : current ? "ring-dna-gold" : "ring-dna-line-strong",
                )}
              >
                {done ? <span className="size-1.5 rounded-full bg-dna-base" /> : current ? <span className="size-1.5 rounded-full bg-dna-gold" /> : null}
              </span>
              <span className={cn(done || current ? "text-dna-ivory" : "text-dna-titanium")}>
                {label}
                <span className="sr-only">{done ? " (done)" : current ? " (now)" : ""}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="enc-them" className="flex flex-col gap-2 rounded-dna-control p-4 ring-1 ring-dna-line-faint ring-inset">
          <h3 id="enc-them" className="dna-eyebrow">
            {introduced ? "Tomás · The Print Room" : "Someone, anonymous until you both say yes"}
          </h3>
          <p className="text-dna-sm text-dna-ivory">{ENCOUNTER.summary}</p>
          <p className="text-dna-xs text-dna-titanium">Their answer: {them === "waiting" ? "not yet" : them === "yes" ? "yes" : "expired"}</p>
        </section>
        <section aria-labelledby="enc-you" className="flex flex-col gap-2 rounded-dna-control p-4 ring-1 ring-dna-line-faint ring-inset">
          <h3 id="enc-you" className="dna-eyebrow">{introduced ? "You · they can now see your Room" : "What they would see about you"}</h3>
          <p className="text-dna-sm text-dna-ivory">{ENCOUNTER.yourSummary}</p>
          <p className="text-dna-xs text-dna-titanium">Written by your engine on your machine, approved by you. No name, Room or photo.</p>
        </section>
      </div>

      <p role="status" className="text-dna-sm text-dna-ivory">
        {status}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        {you === "waiting" ? (
          <>
            <button type="button" className="dna-btn dna-btn-primary" onClick={() => setYou("yes")}>
              Yes, introduce us
            </button>
            <button type="button" className="dna-btn dna-btn-secondary" onClick={() => setYou("no")}>
              Not now
            </button>
          </>
        ) : null}
        {you === "yes" && them === "waiting" ? (
          <>
            <button type="button" className="dna-btn dna-btn-secondary" onClick={() => setThem("yes")}>
              Simulate their yes (sample)
            </button>
            <button type="button" className="dna-btn dna-btn-quiet" onClick={() => setThem("no")}>
              Simulate no answer (sample)
            </button>
          </>
        ) : null}
        {introduced ? (
          <span className="dna-btn dna-btn-secondary" aria-disabled="true">
            Open the thread (preview only)
          </span>
        ) : null}
        {you !== "waiting" ? (
          <button
            type="button"
            className="dna-btn dna-btn-quiet"
            onClick={() => {
              setYou("waiting");
              setThem("waiting");
            }}
          >
            Start the sample again
          </button>
        ) : null}
        <button type="button" className="dna-btn dna-btn-quiet" aria-expanded={why} onClick={() => setWhy((v) => !v)}>
          Why this?
        </button>
      </div>
      {why ? (
        <ul className="flex flex-col gap-1 text-dna-xs text-dna-titanium">
          {ENCOUNTER.reasons.map((r) => (
            <li key={r}>· {r}</li>
          ))}
        </ul>
      ) : null}
      <p className="text-dna-xs text-dna-titanium">
        No cold messages: a thread opens only when both people say yes. Either person can block at any time.
      </p>
    </div>
  );
}
