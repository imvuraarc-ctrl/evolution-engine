import "server-only";
import type { DatabaseSync, SQLRow } from "node:sqlite";
import type { ActivityAction, ActivityEntityType, ActivityEvent } from "@/lib/domain/activity";

function toEvent(row: SQLRow): ActivityEvent {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    entityType: String(row.entity_type) as ActivityEntityType,
    entityId: String(row.entity_id),
    action: String(row.action) as ActivityAction,
    summary: String(row.summary),
    createdAt: String(row.created_at),
  };
}

export function recordActivity(
  db: DatabaseSync,
  event: Omit<ActivityEvent, "id">,
): void {
  db.prepare(
    `INSERT INTO activity_events (id, workspace_id, entity_type, entity_id, action, summary, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    crypto.randomUUID(),
    event.workspaceId,
    event.entityType,
    event.entityId,
    event.action,
    event.summary,
    event.createdAt,
  );
}

export function listActivity(db: DatabaseSync, workspaceId: string, limit: number): ActivityEvent[] {
  return db
    .prepare(
      `SELECT * FROM activity_events WHERE workspace_id = ?
       ORDER BY created_at DESC, rowid DESC LIMIT ?`,
    )
    .all(workspaceId, limit)
    .map(toEvent);
}
