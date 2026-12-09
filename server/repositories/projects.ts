import "server-only";
import type { DatabaseSync, SQLRow } from "node:sqlite";
import type {
  Project,
  ProjectInput,
  ProjectStatus,
  ProjectSummary,
} from "@/lib/domain/projects";

/**
 * SQL for projects. Every query is scoped by `workspaceId`, so adding
 * accounts and multiple workspaces later needs no query changes.
 */

const SUMMARY_SELECT = `
  SELECT p.*,
    (SELECT COUNT(*) FROM objectives o WHERE o.project_id = p.id) AS objective_count,
    (SELECT COUNT(*) FROM objectives o WHERE o.project_id = p.id AND o.status = 'completed') AS completed_objective_count
  FROM projects p
`;

function toProject(row: SQLRow): Project {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    name: String(row.name),
    description: String(row.description ?? ""),
    status: String(row.status) as ProjectStatus,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function toSummary(row: SQLRow): ProjectSummary {
  return {
    ...toProject(row),
    objectiveCount: Number(row.objective_count ?? 0),
    completedObjectiveCount: Number(row.completed_objective_count ?? 0),
  };
}

export function listProjects(db: DatabaseSync, workspaceId: string): ProjectSummary[] {
  return db
    .prepare(`${SUMMARY_SELECT} WHERE p.workspace_id = ? ORDER BY p.updated_at DESC`)
    .all(workspaceId)
    .map(toSummary);
}

export function findProject(
  db: DatabaseSync,
  workspaceId: string,
  id: string,
): ProjectSummary | null {
  const row = db
    .prepare(`${SUMMARY_SELECT} WHERE p.workspace_id = ? AND p.id = ?`)
    .get(workspaceId, id);
  return row ? toSummary(row) : null;
}

export function insertProject(
  db: DatabaseSync,
  workspaceId: string,
  input: ProjectInput,
  now: string,
): Project {
  const project: Project = {
    id: crypto.randomUUID(),
    workspaceId,
    ...input,
    createdAt: now,
    updatedAt: now,
  };
  db.prepare(
    `INSERT INTO projects (id, workspace_id, name, description, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    project.id,
    workspaceId,
    project.name,
    project.description,
    project.status,
    project.createdAt,
    project.updatedAt,
  );
  return project;
}

export function updateProject(
  db: DatabaseSync,
  workspaceId: string,
  id: string,
  input: ProjectInput,
  now: string,
): boolean {
  const result = db
    .prepare(
      `UPDATE projects SET name = ?, description = ?, status = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
    )
    .run(input.name, input.description, input.status, now, workspaceId, id);
  return Number(result.changes) > 0;
}

/** Bumps `updated_at` when the project's objectives change. */
export function touchProject(db: DatabaseSync, workspaceId: string, id: string, now: string): void {
  db.prepare("UPDATE projects SET updated_at = ? WHERE workspace_id = ? AND id = ?").run(
    now,
    workspaceId,
    id,
  );
}

/** Deletes the project; its objectives are removed by ON DELETE CASCADE. */
export function deleteProject(db: DatabaseSync, workspaceId: string, id: string): boolean {
  const result = db
    .prepare("DELETE FROM projects WHERE workspace_id = ? AND id = ?")
    .run(workspaceId, id);
  return Number(result.changes) > 0;
}
