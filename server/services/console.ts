import "server-only";
import { io } from "next/cache";
import { describeConfiguration, resolveActiveProvider } from "../ai/config";
import { getDb } from "../db/connection";
import { countAgents, findLastContextUse, findRunningRun, latestActivityAt, pingDatabase } from "../repositories/console";
import { getRequestsThisMinute, getUsageToday } from "../security/permissions";
import type { WorkspaceContext } from "../workspace-context";
import { replyInProgressSince } from "./work-in-progress";

/**
 * Data for the console frame: the Companion Module and the start-up checks.
 * Real data only. A value the app does not have is null, and the interface
 * leaves it out rather than showing a placeholder.
 */

export type CompanionStatus = {
  /** The agent run in progress right now or, failing that, a Lab reply being generated. */
  running: { agent: string; startedAt: string } | null;
  /** The last AI call's estimated input against its context window. */
  context: { input: number; window: number } | null;
  /** Tokens used today against the daily budget. */
  budget: { used: number; limit: number };
  /** The configured model. `reachable` only for a local model that the start-up check has tried. */
  model: { name: string; reachable?: boolean } | null;
};

export type StartupCheck = { id: "database" | "provider" | "local_model"; label: string; ok: boolean; result: string; help?: string };

/**
 * The last local-model check, kept in memory for the Companion. It is the
 * only way the app can know a model is reachable; cloud models are never
 * checked, because that would need a paid call.
 */
let lastLocalCheck: { baseUrl: string; reachable: boolean } | null = null;

/** How long the start-up waits for the local model before saying it did not answer. */
export const LOCAL_CHECK_TIMEOUT_MS = 1_500;

const PURPOSE_LABEL: Record<string, string> = {
  task: "Agent",
  coordination_plan: "Coordinator",
  coordination_report: "Coordinator",
};

export async function getCompanionStatus(ctx: WorkspaceContext): Promise<CompanionStatus> {
  await io();
  const db = getDb();
  const running = findRunningRun(db, ctx.workspaceId);
  const replying = replyInProgressSince(ctx.workspaceId);
  const context = findLastContextUse(db, ctx.workspaceId);
  const usage = getUsageToday(ctx);
  const { active } = describeConfiguration();
  const resolved = active?.id === "local" ? resolveActiveProvider() : null;
  const reachable =
    resolved?.baseUrl && lastLocalCheck && lastLocalCheck.baseUrl === resolved.baseUrl ? lastLocalCheck.reachable : undefined;

  return {
    running: running
      ? { agent: running.agentName ?? PURPOSE_LABEL[running.purpose] ?? "Agent", startedAt: running.startedAt }
      : replying
        ? { agent: "Evolution Lab", startedAt: replying }
        : null,
    context: context ? { input: context.input, window: context.window } : null,
    budget: { used: usage.tokens, limit: usage.limit },
    model: active?.model ? { name: active.model, ...(reachable === undefined ? {} : { reachable }) } : null,
  };
}

/** Asks an OpenAI-compatible local server for its model list: free, and proves it answers. */
async function localModelAnswers(baseUrl: string, apiKey: string | null, fetchImpl: typeof fetch): Promise<boolean> {
  try {
    const response = await fetchImpl(`${baseUrl.replace(/\/+$/, "")}/models`, {
      headers: apiKey ? { authorization: `Bearer ${apiKey}` } : {},
      signal: AbortSignal.timeout(LOCAL_CHECK_TIMEOUT_MS),
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * The start-up checks: only what the app can really find out, quickly.
 * Never throws; a failed check is reported plainly and the app carries on.
 */
export async function runStartupChecks(fetchImpl: typeof fetch = fetch): Promise<StartupCheck[]> {
  await io();
  const checks: StartupCheck[] = [];

  let databaseOk = false;
  try {
    databaseOk = pingDatabase(getDb());
  } catch {
    databaseOk = false;
  }
  checks.push(
    databaseOk
      ? { id: "database", label: "Database", ok: true, result: "OK" }
      : { id: "database", label: "Database", ok: false, result: "Unavailable", help: "Your workspace data could not be read. Restart the app; if it keeps happening, check the database file." },
  );

  const configuration = describeConfiguration();
  const active = configuration.active;
  checks.push(
    active
      ? { id: "provider", label: "AI provider", ok: true, result: active.label }
      : {
          id: "provider",
          label: "AI provider",
          ok: false,
          result: "Not set up",
          help: "No AI provider is configured, so the Evolution Lab and agents cannot run. Everything else works.",
        },
  );

  if (active?.id === "local") {
    const resolved = resolveActiveProvider();
    if (resolved?.baseUrl) {
      const reachable = await localModelAnswers(resolved.baseUrl, resolved.apiKey, fetchImpl);
      lastLocalCheck = { baseUrl: resolved.baseUrl, reachable };
      checks.push(
        reachable
          ? { id: "local_model", label: "Local model", ok: true, result: "Ready" }
          : {
              id: "local_model",
              label: "Local model",
              ok: false,
              result: "Offline",
              help: "The local model did not answer. Start Ollama, then open the Evolution Lab again. Everything else works.",
            },
      );
    }
  }
  return checks;
}

/** Facts for the Overview's destination tiles (projects and objectives come from the workspace overview). */
export async function getHomeFacts(ctx: WorkspaceContext) {
  await io();
  const db = getDb();
  return {
    agents: countAgents(db, ctx.workspaceId),
    lastActivityAt: latestActivityAt(db, ctx.workspaceId),
    requests: getRequestsThisMinute(ctx),
  };
}


/** Test-only: forget the last local-model check. */
export function resetLocalCheckForTests() {
  lastLocalCheck = null;
}
