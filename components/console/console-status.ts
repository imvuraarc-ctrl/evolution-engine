"use client";

import { useSyncExternalStore } from "react";

/**
 * One shared reader of the Companion's real data (GET /api/console/status),
 * however many Companion views are mounted. It refreshes every few seconds
 * while the page is visible, and ticks once a second only while a run is in
 * progress (for the elapsed time). Nothing runs while the tab is hidden.
 */

export type ConsoleStatus = {
  running: { agent: string; startedAt: string } | null;
  context: { input: number; window: number } | null;
  budget: { used: number; limit: number };
  model: { name: string; reachable?: boolean } | null;
};

export type ConsoleSnapshot =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; status: ConsoleStatus; now: number };

const REFRESH_MS = 5_000;
const LOADING: ConsoleSnapshot = { state: "loading" };

let snapshot: ConsoleSnapshot = LOADING;
const listeners = new Set<() => void>();
let refreshTimer: number | undefined;
let tickTimer: number | undefined;

function publish(next: ConsoleSnapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

function syncTicker() {
  const running = snapshot.state === "ready" && snapshot.status.running !== null;
  if (running && tickTimer === undefined) {
    tickTimer = window.setInterval(() => {
      if (snapshot.state === "ready") publish({ ...snapshot, now: Date.now() });
    }, 1_000);
  } else if (!running && tickTimer !== undefined) {
    window.clearInterval(tickTimer);
    tickTimer = undefined;
  }
}

async function refresh() {
  if (document.visibilityState === "hidden") return;
  try {
    const response = await fetch("/api/console/status", { cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    publish({ state: "ready", status: (await response.json()) as ConsoleStatus, now: Date.now() });
  } catch {
    // Keep the last good reading if there is one; otherwise say it plainly.
    if (snapshot.state !== "ready") publish({ state: "error" });
  }
  syncTicker();
}

/** Asks for a fresh reading now (e.g. after the start-up checks have run). */
export function refreshConsoleStatus() {
  void refresh();
}

function start() {
  void refresh();
  refreshTimer = window.setInterval(() => void refresh(), REFRESH_MS);
  document.addEventListener("visibilitychange", refreshConsoleStatus);
}

function stop() {
  window.clearInterval(refreshTimer);
  window.clearInterval(tickTimer);
  refreshTimer = undefined;
  tickTimer = undefined;
  document.removeEventListener("visibilitychange", refreshConsoleStatus);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

export function useConsoleStatus(): ConsoleSnapshot {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => LOADING,
  );
}

/** "mm:ss" (or "h:mm:ss") since an ISO time; never negative. */
export function formatElapsed(startedAt: string, now: number): string {
  const total = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}
