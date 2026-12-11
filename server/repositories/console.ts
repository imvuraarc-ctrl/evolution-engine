import "server-only";
import type { DatabaseSync } from "node:sqlite";

/**
 * Read-only queries behind the Companion Module and the Overview's
 * destination tiles. Nothing here writes.
 */

export type RunningRun = { agentName: string | null; purpose: string; startedAt: string };

/** The newest agent run still in progress, if any. */
export function findRunningRun(db: DatabaseSync, workspaceId: string): RunningRun | null {
  const row = db
    .prepare(
      `SELECT a.name AS agent_name, r.purpose, r.started_at
         FROM agent_runs r LEFT JOIN agents a ON a.id = r.agent_id
        WHERE r.workspace_id = ? AND r.status = 'running'
        ORDER BY r.started_at DESC LIMIT 1`,
    )
    .get(workspaceId);
  if (!row) return null;
  return {
    agentName: row.agent_name == null ? null : String(row.agent_name),
    purpose: String(row.purpose),
    startedAt: String(row.started_at),
  };
}

export type ContextUse = { input: number; window: number; at: string };

/**
 * The most recent AI call that recorded its context budget: a Lab reply or
 * an agent run, whichever is newer. Calls refused before sending still
 * record their estimate, which is what the person needs to see.
 */
export function findLastContextUse(db: DatabaseSync, workspaceId: string): ContextUse | null {
  const row = db
    .prepare(
      `SELECT input, window, at FROM (
         SELECT estimated_input_tokens AS input, context_window AS window, created_at AS at
           FROM messages
          WHERE workspace_id = ? AND role = 'assistant'
            AND estimated_input_tokens IS NOT NULL AND context_window IS NOT NULL
         UNION ALL
         SELECT estimated_input_tokens, context_window, started_at
           FROM agent_runs
          WHERE workspace_id = ?
            AND estimated_input_tokens IS NOT NULL AND context_window IS NOT NULL
       ) ORDER BY at DESC LIMIT 1`,
    )
    .get(workspaceId, workspaceId);
  if (!row) return null;
  return { input: Number(row.input), window: Number(row.window), at: String(row.at) };
}

/** Agents by status, for the Overview's Agents tile. */
export function countAgents(db: DatabaseSync, workspaceId: string): { total: number; active: number } {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active
         FROM agents WHERE workspace_id = ? AND status != 'archived'`,
    )
    .get(workspaceId);
  return { total: Number(row?.total ?? 0), active: Number(row?.active ?? 0) };
}

/** When the newest activity entry was recorded, for the Overview's Activity tile. */
export function latestActivityAt(db: DatabaseSync, workspaceId: string): string | null {
  const row = db.prepare(`SELECT MAX(created_at) AS at FROM activity_events WHERE workspace_id = ?`).get(workspaceId);
  return row?.at == null ? null : String(row.at);
}

/** Proves the database answers a query (start-up check). */
export function pingDatabase(db: DatabaseSync): boolean {
  const row = db.prepare("SELECT 1 AS ok").get();
  return Number(row?.ok) === 1;
}
