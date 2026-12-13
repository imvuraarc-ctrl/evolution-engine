import "server-only";
import { getDb } from "../db/connection";
import { failStaleRuns } from "../repositories/engine";
import { duePolicies, runPolicy } from "../services/engine-policies";
import { dueWork, runEngine } from "../services/engine";
import { DEFAULT_WORKSPACE_ID } from "../workspace-context";

/**
 * How the engine runs (docs/social/feed.md §C, "Cadence").
 *
 * - It lives inside the app's own server process, started once by
 *   instrumentation.ts. There is no operating-system service: when the app is
 *   closed or the computer sleeps, nothing runs.
 * - Every 30 seconds it asks what is due: the latest check-in time that has
 *   passed today, a reaction to a post from the last half hour, or one of the
 *   owner's rules. A closed app does not catch up: on the next start at most
 *   the most recent missed check-in runs, once.
 * - Each piece of work claims a slot in engine_runs first (a unique index), so
 *   the same check-in, reaction or rule run can never happen twice, across
 *   restarts or simultaneous ticks.
 * - One tick at a time: a slow model request makes later ticks wait their turn.
 * - Every request goes through the permission layer as the `engine` actor,
 *   within its own share of the limits; paused and quiet hours stop it.
 */

const TICK_MS = Number(process.env.EVOLUTION_ENGINE_TICK_MS) > 0 ? Number(process.env.EVOLUTION_ENGINE_TICK_MS) : 30_000;
/** A run still "running" after this long was cut off by a stopped server. */
const STALE_MS = 20 * 60_000;

type SchedulerState = {
  timer: ReturnType<typeof setInterval> | null;
  busy: boolean;
  /** When this server started the scheduler, and when a pass last began and ended (the heartbeat). */
  startedAt: number | null;
  beatAt: number | null;
  busySince: number | null;
};

const globalState = globalThis as typeof globalThis & { __evolutionEngineScheduler?: SchedulerState };

/** One pass: close stale runs, then the due check-in, reactions and rules, one after another. */
export async function tick(workspaceId = DEFAULT_WORKSPACE_ID, now = new Date()): Promise<void> {
  failStaleRuns(getDb(), workspaceId, new Date(now.getTime() - STALE_MS).toISOString(), now.toISOString());
  const due = dueWork(workspaceId, now);
  for (const postId of due.reactionPostIds) {
    await runEngine(workspaceId, { trigger: "reaction", slot: `reaction:${postId}`, focusPostId: postId, now });
  }
  if (due.checkInSlot) await runEngine(workspaceId, { trigger: "check_in", slot: due.checkInSlot, focusPostId: null, now });
  for (const policy of duePolicies(workspaceId, now)) await runPolicy(workspaceId, policy.id, { now });
}

export function startEngineScheduler(): void {
  const state = (globalState.__evolutionEngineScheduler ??= { timer: null, busy: false, startedAt: null, beatAt: null, busySince: null });
  if (state.timer || process.env.EVOLUTION_ENGINE_SCHEDULER === "off") return;
  state.startedAt = Date.now();
  state.timer = setInterval(() => {
    if (state.busy) return;
    state.busy = true;
    state.beatAt = state.busySince = Date.now();
    tick()
      .catch((error: unknown) => {
        // Never crash the app; never log the owner's content.
        console.error("Engine scheduler: a pass failed.", error instanceof Error ? error.name : "unknown");
      })
      .finally(() => {
        state.busy = false;
        state.busySince = null;
        state.beatAt = Date.now();
      });
  }, TICK_MS);
  state.timer.unref?.();
}

export type SchedulerHealth =
  | { state: "running"; lastBeatAt: string | null }
  | { state: "not_running"; reason: "off" | "never_started" | "stalled"; lastBeatAt: string | null };

/**
 * Whether the scheduler in this server process is alive, for the owner to see (never silent): it beats
 * at the start and end of every pass; a pass that holds a model call keeps it alive up to 20 minutes.
 */
export function schedulerHealth(now = Date.now()): SchedulerHealth {
  const state = globalState.__evolutionEngineScheduler;
  const lastBeatAt = state?.beatAt ? new Date(state.beatAt).toISOString() : null;
  if (process.env.EVOLUTION_ENGINE_SCHEDULER === "off") return { state: "not_running", reason: "off", lastBeatAt };
  if (!state?.timer || state.startedAt === null) return { state: "not_running", reason: "never_started", lastBeatAt };
  if (state.busySince !== null) return now - state.busySince < STALE_MS ? { state: "running", lastBeatAt } : { state: "not_running", reason: "stalled", lastBeatAt };
  const last = state.beatAt ?? state.startedAt;
  return now - last <= Math.max(3 * TICK_MS, 120_000) ? { state: "running", lastBeatAt } : { state: "not_running", reason: "stalled", lastBeatAt };
}

export function stopEngineScheduler(): void {
  const state = globalState.__evolutionEngineScheduler;
  if (state?.timer) clearInterval(state.timer);
  if (state) state.timer = null;
}
