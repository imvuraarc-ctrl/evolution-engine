import "server-only";
import type { DatabaseSync, SQLRow } from "node:sqlite";
import type { Agent, AgentInput, AgentProvider, AgentRole, AgentStatus, AgentSummary } from "@/lib/domain/agents";
import { storedActorType, type Actor } from "../workspace-context";

function toAgent(row: SQLRow): Agent {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    name: String(row.name),
    description: String(row.description ?? ""),
    role: String(row.role) as AgentRole,
    instructions: String(row.instructions ?? ""),
    provider: String(row.provider) as AgentProvider,
    model: row.model == null ? null : String(row.model),
    status: String(row.status) as AgentStatus,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

const SUMMARY_SELECT = `
  SELECT a.*,
    (SELECT COUNT(*) FROM agent_tasks t WHERE t.agent_id = a.id AND t.status IN ('pending','queued','running')) AS open_count,
    (SELECT COUNT(*) FROM agent_tasks t WHERE t.agent_id = a.id AND t.status = 'completed') AS completed_count,
    (SELECT MAX(r.started_at) FROM agent_runs r WHERE r.agent_id = a.id) AS last_run_at
  FROM agents a
`;

function toSummary(row: SQLRow): AgentSummary {
  return {
    ...toAgent(row),
    openTaskCount: Number(row.open_count ?? 0),
    completedTaskCount: Number(row.completed_count ?? 0),
    lastRunAt: row.last_run_at == null ? null : String(row.last_run_at),
  };
}

const STATUS_ORDER = "CASE a.status WHEN 'active' THEN 0 WHEN 'inactive' THEN 1 ELSE 2 END";

export function listAgents(db: DatabaseSync, workspaceId: string): AgentSummary[] {
  return db
    .prepare(`${SUMMARY_SELECT} WHERE a.workspace_id = ? ORDER BY ${STATUS_ORDER}, a.name COLLATE NOCASE`)
    .all(workspaceId)
    .map(toSummary);
}

export function findAgent(db: DatabaseSync, workspaceId: string, id: string): AgentSummary | null {
  const row = db.prepare(`${SUMMARY_SELECT} WHERE a.workspace_id = ? AND a.id = ?`).get(workspaceId, id);
  return row ? toSummary(row) : null;
}

export function findAgentByName(db: DatabaseSync, workspaceId: string, name: string): Agent | null {
  const row = db
    .prepare("SELECT * FROM agents WHERE workspace_id = ? AND name = ? COLLATE NOCASE")
    .get(workspaceId, name);
  return row ? toAgent(row) : null;
}

/** First active agent with a role, used to staff coordinator proposals. */
export function findActiveAgentForRole(db: DatabaseSync, workspaceId: string, role: AgentRole): Agent | null {
  const row = db
    .prepare(
      `SELECT * FROM agents WHERE workspace_id = ? AND role = ? AND status = 'active'
       ORDER BY created_at ASC LIMIT 1`,
    )
    .get(workspaceId, role);
  return row ? toAgent(row) : null;
}

export function insertAgent(db: DatabaseSync, workspaceId: string, input: AgentInput, now: string): Agent {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO agents (id, workspace_id, name, description, role, instructions, provider, model, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
  ).run(id, workspaceId, input.name, input.description, input.role, input.instructions, input.provider, input.model, now, now);
  return toAgent(db.prepare("SELECT * FROM agents WHERE id = ?").get(id)!);
}

export function updateAgent(db: DatabaseSync, workspaceId: string, id: string, input: AgentInput, now: string): void {
  db.prepare(
    `UPDATE agents SET name = ?, description = ?, role = ?, instructions = ?, provider = ?, model = ?, updated_at = ?
     WHERE workspace_id = ? AND id = ?`,
  ).run(input.name, input.description, input.role, input.instructions, input.provider, input.model, now, workspaceId, id);
}

export function setAgentStatus(db: DatabaseSync, workspaceId: string, id: string, status: AgentStatus, now: string): void {
  db.prepare("UPDATE agents SET status = ?, updated_at = ? WHERE workspace_id = ? AND id = ?").run(
    status,
    now,
    workspaceId,
    id,
  );
}

/* ---------- audit trail ---------- */

export type AgentEvent = {
  id: string;
  actorType: Actor["type"];
  actorId: string;
  entityType: "agent" | "task" | "coordination";
  entityId: string;
  action: string;
  summary: string;
  createdAt: string;
};

export function recordAgentEvent(
  db: DatabaseSync,
  workspaceId: string,
  actor: Actor,
  event: Pick<AgentEvent, "entityType" | "entityId" | "action" | "summary">,
  now: string,
): void {
  db.prepare(
    `INSERT INTO agent_events (id, workspace_id, actor_type, actor_id, entity_type, entity_id, action, summary, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(crypto.randomUUID(), workspaceId, storedActorType(actor), actor.id, event.entityType, event.entityId, event.action, event.summary, now);
}

export function listAgentEvents(
  db: DatabaseSync,
  workspaceId: string,
  options: { entityId?: string; limit?: number } = {},
): AgentEvent[] {
  const where = options.entityId ? "AND entity_id = ?" : "";
  const params = options.entityId ? [workspaceId, options.entityId] : [workspaceId];
  return db
    .prepare(
      `SELECT * FROM agent_events WHERE workspace_id = ? ${where}
       ORDER BY created_at DESC, rowid DESC LIMIT ?`,
    )
    .all(...params, options.limit ?? 30)
    .map((row) => ({
      id: String(row.id),
      actorType: (String(row.actor_type) === "system" && String(row.actor_id) === "engine" ? "engine" : String(row.actor_type)) as Actor["type"],
      actorId: String(row.actor_id),
      entityType: String(row.entity_type) as AgentEvent["entityType"],
      entityId: String(row.entity_id),
      action: String(row.action),
      summary: String(row.summary),
      createdAt: String(row.created_at),
    }));
}
