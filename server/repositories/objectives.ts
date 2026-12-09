import "server-only";
import type { DatabaseSync, SQLRow } from "node:sqlite";
import type {
  Objective,
  ObjectiveInput,
  ObjectivePriority,
  ObjectiveStatus,
  ObjectiveWithProject,
} from "@/lib/domain/objectives";

const SELECT_WITH_PROJECT = `
  SELECT o.*, p.name AS project_name
  FROM objectives o
  JOIN projects p ON p.id = o.project_id
`;

function toObjective(row: SQLRow): ObjectiveWithProject {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    projectId: String(row.project_id),
    projectName: String(row.project_name ?? ""),
    title: String(row.title),
    description: String(row.description ?? ""),
    status: String(row.status) as ObjectiveStatus,
    priority: String(row.priority) as ObjectivePriority,
    deadline: row.deadline == null ? null : String(row.deadline),
    completedAt: row.completed_at == null ? null : String(row.completed_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listObjectives(
  db: DatabaseSync,
  workspaceId: string,
  options: { projectId?: string } = {},
): ObjectiveWithProject[] {
  if (options.projectId) {
    return db
      .prepare(`${SELECT_WITH_PROJECT} WHERE o.workspace_id = ? AND o.project_id = ?`)
      .all(workspaceId, options.projectId)
      .map(toObjective);
  }
  return db
    .prepare(`${SELECT_WITH_PROJECT} WHERE o.workspace_id = ?`)
    .all(workspaceId)
    .map(toObjective);
}

export function findObjective(
  db: DatabaseSync,
  workspaceId: string,
  id: string,
): ObjectiveWithProject | null {
  const row = db
    .prepare(`${SELECT_WITH_PROJECT} WHERE o.workspace_id = ? AND o.id = ?`)
    .get(workspaceId, id);
  return row ? toObjective(row) : null;
}

export function insertObjective(
  db: DatabaseSync,
  workspaceId: string,
  input: ObjectiveInput,
  now: string,
): Objective {
  const objective: Objective = {
    id: crypto.randomUUID(),
    workspaceId,
    ...input,
    completedAt: input.status === "completed" ? now : null,
    createdAt: now,
    updatedAt: now,
  };
  db.prepare(
    `INSERT INTO objectives
       (id, workspace_id, project_id, title, description, status, priority, deadline, completed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    objective.id,
    workspaceId,
    objective.projectId,
    objective.title,
    objective.description,
    objective.status,
    objective.priority,
    objective.deadline,
    objective.completedAt,
    objective.createdAt,
    objective.updatedAt,
  );
  return objective;
}

export function updateObjective(
  db: DatabaseSync,
  workspaceId: string,
  id: string,
  input: ObjectiveInput,
  completedAt: string | null,
  now: string,
): boolean {
  const result = db
    .prepare(
      `UPDATE objectives
       SET project_id = ?, title = ?, description = ?, status = ?, priority = ?, deadline = ?,
           completed_at = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
    )
    .run(
      input.projectId,
      input.title,
      input.description,
      input.status,
      input.priority,
      input.deadline,
      completedAt,
      now,
      workspaceId,
      id,
    );
  return Number(result.changes) > 0;
}

export function deleteObjective(db: DatabaseSync, workspaceId: string, id: string): boolean {
  const result = db
    .prepare("DELETE FROM objectives WHERE workspace_id = ? AND id = ?")
    .run(workspaceId, id);
  return Number(result.changes) > 0;
}
