import "server-only";
import type { DatabaseSync } from "node:sqlite";

/**
 * Versioned schema migrations, applied in order and tracked with SQLite's
 * `user_version`. Never edit a shipped migration — append a new one.
 *
 * The schema deliberately uses portable SQL (TEXT ids, ISO-8601 timestamps,
 * CHECK constraints, ON DELETE CASCADE) so it translates directly to
 * PostgreSQL when the app moves to a hosted database.
 */
const migrations: { version: number; name: string; sql: string }[] = [
  {
    version: 1,
    name: "workspaces, projects, objectives, activity",
    sql: `
      CREATE TABLE workspaces (
        id          TEXT PRIMARY KEY,
        name        TEXT NOT NULL,
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL
      );

      CREATE TABLE projects (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        name          TEXT NOT NULL,
        description   TEXT NOT NULL DEFAULT '',
        status        TEXT NOT NULL CHECK (status IN ('active', 'on_hold', 'completed', 'archived')),
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL
      );
      CREATE INDEX projects_workspace_updated_idx ON projects (workspace_id, updated_at DESC);

      CREATE TABLE objectives (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title         TEXT NOT NULL,
        description   TEXT NOT NULL DEFAULT '',
        status        TEXT NOT NULL CHECK (status IN ('not_started', 'in_progress', 'blocked', 'completed')),
        priority      TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
        deadline      TEXT,
        completed_at  TEXT,
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL
      );
      CREATE INDEX objectives_project_idx ON objectives (project_id);
      CREATE INDEX objectives_workspace_status_idx ON objectives (workspace_id, status);

      CREATE TABLE activity_events (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        entity_type   TEXT NOT NULL CHECK (entity_type IN ('project', 'objective')),
        entity_id     TEXT NOT NULL,
        action        TEXT NOT NULL CHECK (action IN ('created', 'updated', 'completed', 'reopened', 'deleted')),
        summary       TEXT NOT NULL,
        created_at    TEXT NOT NULL
      );
      CREATE INDEX activity_workspace_created_idx ON activity_events (workspace_id, created_at DESC);

      INSERT INTO workspaces (id, name, created_at, updated_at)
      VALUES (
        'personal',
        'Personal workspace',
        strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
        strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      );
    `,
  },
];

export function migrate(db: DatabaseSync): void {
  const row = db.prepare("PRAGMA user_version").get();
  const current = Number(row?.user_version ?? 0);

  for (const migration of migrations) {
    if (migration.version <= current) continue;
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(migration.sql);
      db.exec(`PRAGMA user_version = ${migration.version}`);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw new Error(`Database migration ${migration.version} (${migration.name}) failed`, {
        cause: error,
      });
    }
  }
}
