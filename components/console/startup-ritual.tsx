"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { refreshConsoleStatus } from "./console-status";
import { AssemblingMeridian, StartupResults, type StartupCheckView } from "./startup-parts";

/**
 * The start-up ritual: on the first load in a browser session the Meridian
 * assembles while the app runs the checks it can really perform
 * (GET /api/console/startup). About one second; the overlay never waits
 * longer than the checks themselves; a click or any key skips it; instant
 * under reduced motion. A failed check is said plainly and the app carries on.
 * No sound.
 */

export const STARTUP_SEEN_KEY = "evolution-engine:startup-seen";

/** How long the results stay up once they are in: all passed, or something failed. */
const HOLD_MS = { ok: 900, failed: 6_000 } as const;

type Phase = "off" | "checking" | "results" | "closing";

/** The checks never keep the overlay up longer than this; past it, the ritual says so and closes. */
export const CHECKS_TIMEOUT_MS = 6_000;

const UNAVAILABLE: StartupCheckView[] = [
  { label: "Start-up checks", result: "Unavailable", ok: false, help: "The app could not finish its start-up checks. Everything you open will still say if something is wrong." },
];

/*
 * One decision and one request per page load, shared by every effect run.
 * React runs effects twice in development; deciding inside the effect (and
 * cancelling the first run) left the overlay waiting forever.
 */
let session: { show: boolean; checks: Promise<StartupCheckView[]> | null } | null = null;

function startSession(): { show: boolean; checks: Promise<StartupCheckView[]> | null } {
  if (session) return session;
  let seen = true;
  try {
    seen = window.sessionStorage.getItem(STARTUP_SEEN_KEY) === "1";
    if (!seen) window.sessionStorage.setItem(STARTUP_SEEN_KEY, "1");
  } catch {
    seen = true; // storage blocked: never trap anyone behind an overlay
  }
  session = {
    show: !seen,
    checks: seen
      ? null
      : fetch("/api/console/startup", { cache: "no-store", signal: AbortSignal.timeout(CHECKS_TIMEOUT_MS) })
          .then((response) => (response.ok ? (response.json() as Promise<{ checks: StartupCheckView[] }>) : Promise.reject(new Error(String(response.status)))))
          .then((body) => body.checks)
          .catch(() => UNAVAILABLE),
  };
  return session;
}

export function StartupRitual() {
  const [phase, setPhase] = useState<Phase>("off");
  const [checks, setChecks] = useState<StartupCheckView[] | null>(null);
  const [animate, setAnimate] = useState(true);

  // Decide after hydration (storage exists only in the browser), once per page load.
  useEffect(() => {
    const { show, checks: pending } = startSession();
    if (!show || !pending) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    const started = performance.now();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the ritual can only start once storage has been read in the browser
    setAnimate(!reduced);
    setPhase((current) => (current === "off" ? "checking" : current));

    void pending.then((results) => {
      if (cancelled) return;
      // Let the assembly finish (about 0.6s) if the checks came back sooner; never wait longer.
      const wait = reduced ? 0 : Math.max(0, 600 - (performance.now() - started));
      window.setTimeout(() => {
        if (cancelled) return;
        setChecks(results);
        setPhase((current) => (current === "checking" ? "results" : current));
      }, wait);
      refreshConsoleStatus();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Results shown: hold briefly, then close.
  useEffect(() => {
    if (phase !== "results" || !checks) return;
    const failed = checks.some((c) => !c.ok);
    const timer = window.setTimeout(() => setPhase("closing"), (animate ? 320 + checks.length * 180 : 0) + (failed ? HOLD_MS.failed : HOLD_MS.ok));
    return () => window.clearTimeout(timer);
  }, [phase, checks, animate]);

  // Any key skips; closing fades out, then the overlay is gone.
  useEffect(() => {
    if (phase === "off") return;
    if (phase === "closing") {
      const timer = window.setTimeout(() => setPhase("off"), animate ? 160 : 0);
      return () => window.clearTimeout(timer);
    }
    const skip = () => setPhase("closing");
    window.addEventListener("keydown", skip, { once: true });
    return () => window.removeEventListener("keydown", skip);
  }, [phase, animate]);

  if (phase === "off") return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Starting up"
      data-startup={phase}
      onClick={() => setPhase("closing")}
      className={cn(
        "dna dna-surface-base fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-6 p-8",
        animate ? "transition-opacity duration-150 ease-out" : "",
        phase === "closing" ? "opacity-0" : "opacity-100",
      )}
    >
      <AssemblingMeridian animate={animate} />
      {checks ? (
        <StartupResults checks={checks} animate={animate} />
      ) : (
        <p role="status" className="dna-dot text-[0.875rem] leading-5 text-dna-titanium">
          Checking
        </p>
      )}
      <span className="absolute right-4 bottom-4 text-dna-xs text-dna-titanium">Click or press any key to skip</span>
    </div>
  );
}
