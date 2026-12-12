/**
 * Runs once when the app's server starts. It starts the engine's scheduler
 * (server/engine/scheduler.ts): only in the Node.js server, never in the
 * browser or during a build, and only once per server, even after hot reloads.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // A production build also loads this file; the engine never runs (or opens the database) then.
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { startEngineScheduler } = await import("./server/engine/scheduler");
  startEngineScheduler();
}
