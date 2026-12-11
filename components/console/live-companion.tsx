"use client";

import { CompanionModule } from "./companion";
import { formatElapsed, useConsoleStatus } from "./console-status";
import { Meridian } from "./meridian";

/** The Companion Module with the app's real data, plus honest loading and error states. */
export function LiveCompanion({ compact = false }: { compact?: boolean }) {
  const reading = useConsoleStatus();

  if (reading.state !== "ready") {
    const failed = reading.state === "error";
    return (
      <section aria-label="Companion: what the app is doing" className="dna-polymer flex w-full items-center gap-3 rounded-dna-card px-3 py-2.5" data-companion={reading.state}>
        <Meridian size={28} ticks={false} ringTone="titanium" />
        {failed ? (
          <span className="text-dna-xs text-dna-titanium">Status unavailable. It will try again shortly.</span>
        ) : (
          <span role="status" className="sr-only">
            Loading status…
          </span>
        )}
      </section>
    );
  }

  const { status, now } = reading;
  return (
    <div data-companion="ready" className="w-full">
      <CompanionModule
        compact={compact}
        state={{
          running: status.running ? { agent: status.running.agent, elapsed: formatElapsed(status.running.startedAt, now) } : null,
          context: status.context,
          budget: status.budget,
          model: status.model,
        }}
      />
    </div>
  );
}
