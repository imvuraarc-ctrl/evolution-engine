import "server-only";
import type { DatabaseSync, SQLRow } from "node:sqlite";
import type {
  Coordination,
  CoordinationInput,
  CoordinationStatus,
  CoordinationSummary,
} from "@/lib/domain/coordination";

const SELECT = `
  SELECT c.*, a.name AS coordinator_name, p.name AS project_name, o.title AS objective_title,
    (SELECT COUNT(*) FROM agent_tasks t WHERE t.coordination_id = c.id AND t.status <> 'cancelled') AS task_count,
    (SELECT COUNT(*) FROM agent_tasks t WHERE t.coordination_id = c.id AND t.status = 'completed') AS completed_count,
    (SELECT COUNT(*) FROM agent_tasks t WHERE t.coordination_id = c.id AND t.status = 'failed') AS failed_count
  FROM coordinations c
  LEFT JOIN agents a ON a.id = c.coordinator_agent_id
  LEFT JOIN projects p ON p.id = c.project_id
  LEFT JOIN objectives o ON o.id = c.objective_id
`;

const nullable = (value: SQLRow[string]) => (value == null ? null : String(value));

function toCoordination(row: SQLRow): CoordinationSummary {
  const base: Coordination = {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    title: String(row.title),
    goal: String(row.goal),
    coordinatorAgentId: nullable(row.coordinator_agent_id),
    coordinatorName: nullable(row.coordinator_name),
    projectId: nullable(row.project_id),
    projectName: nullable(row.project_name),
    objectiveId: nullable(row.objective_id),
    objectiveTitle: nullable(row.objective_title),
    status: String(row.status) as CoordinationStatus,
    maxTasks: Number(row.max_tasks ?? 8),
    summary: nullable(row.summary),
    report: nullable(row.report),
    lastError: nullable(row.last_error),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
  return {
    ...base,
    taskCount: Number(row.task_count ?? 0),
    completedCount: Number(row.completed_count ?? 0),
    failedCount: Number(row.failed_count ?? 0),
  };
}

export function listCoordinations(db: DatabaseSync, workspaceId: string, limit = 50): CoordinationSummary[] {
  return db
    .prepare(`${SELECT} WHERE c.workspace_id = ? ORDER BY c.updated_at DESC LIMIT ?`)
    .all(workspaceId, limit)
    .map(toCoordination);
}

export function findCoordination(db: DatabaseSync, workspaceId: string, id: string): CoordinationSummary | null {
  const row = db.prepare(`${SELECT} WHERE c.workspace_id = ? AND c.id = ?`).get(workspaceId, id);
  return row ? toCoordination(row) : null;
}

export function insertCoordination(
  db: DatabaseSync,
  workspaceId: string,
  input: CoordinationInput,
  createdBy: string,
  now: string,
): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO coordinations
       (id, workspace_id, title, goal, coordinator_agent_id, project_id, objective_id, status, max_tasks, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?)`,
  ).run(
    id,
    workspaceId,
    input.title,
    input.goal,
    input.coordinatorAgentId,
    input.projectId,
    input.objectiveId,
    input.maxTasks,
    createdBy,
    now,
    now,
  );
  return id;
}

export function updateCoordination(
  db: DatabaseSync,
  workspaceId: string,
  id: string,
  values: { status?: CoordinationStatus; summary?: string | null; report?: string | null; lastError?: string | null },
  now: string,
): void {
  const sets: string[] = ["updated_at = ?"];
  const params: (string | null)[] = [now];
  if (values.status !== undefined) {
    sets.push("status = ?");
    params.push(values.status);
  }
  if (values.summary !== undefined) {
    sets.push("summary = ?");
    params.push(values.summary);
  }
  if (values.report !== undefined) {
    sets.push("report = ?");
    params.push(values.report);
  }
  if (values.lastError !== undefined) {
    sets.push("last_error = ?");
    params.push(values.lastError);
  }
  db.prepare(`UPDATE coordinations SET ${sets.join(", ")} WHERE workspace_id = ? AND id = ?`).run(
    ...params,
    workspaceId,
    id,
  );
}
