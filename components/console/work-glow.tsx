"use client";

import { useConsoleStatus } from "./console-status";
import { GlowLayer } from "./glow-layer";

/**
 * Sapphire light behind the translucent panels while AI work is really in
 * progress: an agent run, or a Lab reply being generated (the Companion's
 * own data). Off otherwise, and off while the status is unknown.
 */
export function WorkGlow() {
  const reading = useConsoleStatus();
  return <GlowLayer on={reading.state === "ready" && reading.status.running !== null} />;
}
