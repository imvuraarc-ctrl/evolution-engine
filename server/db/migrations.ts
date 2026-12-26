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
  {
    version: 2,
    name: "conversations, messages, plan proposals, authorization log",
    // Additive only: no existing table is altered or rewritten.
    sql: `
      CREATE TABLE conversations (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        project_id    TEXT REFERENCES projects(id) ON DELETE SET NULL,
        title         TEXT NOT NULL,
        created_by    TEXT,              -- future: user id once accounts exist
        agent_id      TEXT,              -- future: owning agent, for agent-specific memory
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL
      );
      CREATE INDEX conversations_workspace_updated_idx ON conversations (workspace_id, updated_at DESC);

      CREATE TABLE messages (
        id               TEXT PRIMARY KEY,
        workspace_id     TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        conversation_id  TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role             TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        kind             TEXT NOT NULL DEFAULT 'chat' CHECK (kind IN ('chat', 'plan')),
        status           TEXT NOT NULL CHECK (status IN ('complete', 'error')),
        content          TEXT NOT NULL,
        author_id        TEXT,           -- future: user or agent id
        provider         TEXT,
        model            TEXT,
        input_tokens     INTEGER,
        output_tokens    INTEGER,
        error_code       TEXT,
        created_at       TEXT NOT NULL
      );
      CREATE INDEX messages_conversation_idx ON messages (conversation_id, created_at);
      CREATE INDEX messages_workspace_created_idx ON messages (workspace_id, created_at);

      CREATE TABLE plan_proposals (
        id                   TEXT PRIMARY KEY,
        workspace_id         TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        conversation_id      TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        message_id           TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        status               TEXT NOT NULL CHECK (status IN ('proposed', 'accepted', 'dismissed')),
        plan_json            TEXT NOT NULL,
        accepted_project_id  TEXT REFERENCES projects(id) ON DELETE SET NULL,
        created_at           TEXT NOT NULL,
        updated_at           TEXT NOT NULL
      );
      CREATE INDEX plan_proposals_conversation_idx ON plan_proposals (conversation_id);

      CREATE TABLE authorization_log (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        actor_type    TEXT NOT NULL CHECK (actor_type IN ('user', 'agent', 'system')),
        actor_id      TEXT NOT NULL,
        action        TEXT NOT NULL,
        tier          TEXT NOT NULL CHECK (tier IN ('autonomous', 'policy', 'protected')),
        decision      TEXT NOT NULL CHECK (decision IN ('allowed', 'denied')),
        reason        TEXT NOT NULL,
        created_at    TEXT NOT NULL
      );
      CREATE INDEX authorization_log_workspace_created_idx ON authorization_log (workspace_id, created_at DESC);
    `,
  },
  {
    version: 3,
    name: "agents, agent tasks, runs, coordinations, agent audit events",
    // Additive only: no existing table is altered or rewritten.
    sql: `
      CREATE TABLE agents (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        name          TEXT NOT NULL,
        description   TEXT NOT NULL DEFAULT '',
        role          TEXT NOT NULL CHECK (role IN ('architect','researcher','planner','developer','designer','tester','coordinator','custom')),
        instructions  TEXT NOT NULL DEFAULT '',
        provider      TEXT NOT NULL DEFAULT 'default' CHECK (provider IN ('default','anthropic','openai','gemini','local')),
        model         TEXT,
        status        TEXT NOT NULL CHECK (status IN ('active','inactive','archived')),
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL
      );
      CREATE UNIQUE INDEX agents_workspace_name_idx ON agents (workspace_id, name COLLATE NOCASE);

      CREATE TABLE coordinations (
        id                    TEXT PRIMARY KEY,
        workspace_id          TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        title                 TEXT NOT NULL,
        goal                  TEXT NOT NULL,
        coordinator_agent_id  TEXT REFERENCES agents(id) ON DELETE SET NULL,
        project_id            TEXT REFERENCES projects(id) ON DELETE SET NULL,
        objective_id          TEXT REFERENCES objectives(id) ON DELETE SET NULL,
        status                TEXT NOT NULL CHECK (status IN ('draft','proposed','active','completed','cancelled')),
        summary               TEXT,
        report                TEXT,
        last_error            TEXT,
        created_by            TEXT NOT NULL,
        created_at            TEXT NOT NULL,
        updated_at            TEXT NOT NULL
      );
      CREATE INDEX coordinations_workspace_updated_idx ON coordinations (workspace_id, updated_at DESC);

      CREATE TABLE agent_tasks (
        id               TEXT PRIMARY KEY,
        workspace_id     TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        title            TEXT NOT NULL,
        description      TEXT NOT NULL,
        agent_id         TEXT REFERENCES agents(id) ON DELETE SET NULL,
        project_id       TEXT REFERENCES projects(id) ON DELETE SET NULL,
        objective_id     TEXT REFERENCES objectives(id) ON DELETE SET NULL,
        coordination_id  TEXT REFERENCES coordinations(id) ON DELETE CASCADE,
        priority         TEXT NOT NULL CHECK (priority IN ('low','medium','high','urgent')),
        status           TEXT NOT NULL CHECK (status IN ('pending','queued','running','completed','failed','cancelled')),
        result           TEXT,
        error_code       TEXT,
        error_message    TEXT,
        attempts         INTEGER NOT NULL DEFAULT 0,
        created_by       TEXT NOT NULL,
        created_at       TEXT NOT NULL,
        updated_at       TEXT NOT NULL,
        queued_at        TEXT,
        started_at       TEXT,
        completed_at     TEXT
      );
      CREATE INDEX agent_tasks_workspace_status_idx ON agent_tasks (workspace_id, status);
      CREATE INDEX agent_tasks_agent_idx ON agent_tasks (agent_id);
      CREATE INDEX agent_tasks_coordination_idx ON agent_tasks (coordination_id);

      CREATE TABLE agent_task_dependencies (
        task_id        TEXT NOT NULL REFERENCES agent_tasks(id) ON DELETE CASCADE,
        depends_on_id  TEXT NOT NULL REFERENCES agent_tasks(id) ON DELETE CASCADE,
        PRIMARY KEY (task_id, depends_on_id),
        CHECK (task_id <> depends_on_id)
      );

      CREATE TABLE agent_runs (
        id               TEXT PRIMARY KEY,
        workspace_id     TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        task_id          TEXT REFERENCES agent_tasks(id) ON DELETE CASCADE,
        coordination_id  TEXT REFERENCES coordinations(id) ON DELETE CASCADE,
        agent_id         TEXT REFERENCES agents(id) ON DELETE SET NULL,
        purpose          TEXT NOT NULL CHECK (purpose IN ('task','coordination_plan','coordination_report')),
        provider         TEXT,
        model            TEXT,
        status           TEXT NOT NULL CHECK (status IN ('running','succeeded','failed')),
        output           TEXT,
        error_code       TEXT,
        error_message    TEXT,
        input_tokens     INTEGER,
        output_tokens    INTEGER,
        triggered_by     TEXT NOT NULL,
        started_at       TEXT NOT NULL,
        finished_at      TEXT,
        duration_ms      INTEGER
      );
      CREATE INDEX agent_runs_workspace_started_idx ON agent_runs (workspace_id, started_at DESC);
      CREATE INDEX agent_runs_task_idx ON agent_runs (task_id);
      CREATE INDEX agent_runs_agent_idx ON agent_runs (agent_id);

      CREATE TABLE agent_events (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        actor_type    TEXT NOT NULL CHECK (actor_type IN ('user','agent','system')),
        actor_id      TEXT NOT NULL,
        entity_type   TEXT NOT NULL CHECK (entity_type IN ('agent','task','coordination')),
        entity_id     TEXT NOT NULL,
        action        TEXT NOT NULL,
        summary       TEXT NOT NULL,
        created_at    TEXT NOT NULL
      );
      CREATE INDEX agent_events_workspace_created_idx ON agent_events (workspace_id, created_at DESC);
    `,
  },
  {
    version: 4,
    name: "per-coordination task limit",
    // Additive only: existing coordinations get 8, the limit that applied before this column existed.
    sql: `
      ALTER TABLE coordinations ADD COLUMN max_tasks INTEGER NOT NULL DEFAULT 8
        CHECK (typeof(max_tasks) = 'integer' AND max_tasks BETWEEN 1 AND 8);
    `,
  },
  {
    version: 5,
    name: "context-budget diagnostics on agent runs and messages",
    // Additive only: nullable columns; rows from before this migration keep NULL (not recorded).
    sql: `
      ALTER TABLE agent_runs ADD COLUMN estimated_input_tokens INTEGER;
      ALTER TABLE agent_runs ADD COLUMN context_window INTEGER;
      ALTER TABLE agent_runs ADD COLUMN reply_token_limit INTEGER;
      ALTER TABLE agent_runs ADD COLUMN prompt_chars INTEGER;
      ALTER TABLE agent_runs ADD COLUMN budget_notes TEXT;
      ALTER TABLE agent_runs ADD COLUMN response_truncated INTEGER CHECK (response_truncated IN (0, 1));

      ALTER TABLE messages ADD COLUMN estimated_input_tokens INTEGER;
      ALTER TABLE messages ADD COLUMN context_window INTEGER;
      ALTER TABLE messages ADD COLUMN reply_token_limit INTEGER;
      ALTER TABLE messages ADD COLUMN prompt_chars INTEGER;
      ALTER TABLE messages ADD COLUMN budget_notes TEXT;
      ALTER TABLE messages ADD COLUMN response_truncated INTEGER CHECK (response_truncated IN (0, 1));
    `,
  },  {
    version: 6,
    name: "Home and the engine's voice: posts, media, engine runs, suggestions, actions, rules, approvals, consent",
    // Additive only (docs/social/feed.md, "Data model"): new tables, plus two columns on agent_runs.
    // Rows from before keep every value; their runs get actor 'owner'. Check-ins and reactions live in
    // engine_runs (agent_runs.purpose has a CHECK that could only change by rebuilding the table).
    sql: `
      CREATE TABLE posts (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        kind          TEXT NOT NULL CHECK (kind IN ('thought','diary','photo','album','music','video','project')),
        body          TEXT NOT NULL DEFAULT '',
        project_id    TEXT REFERENCES projects(id) ON DELETE SET NULL,
        visibility    TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private')),
        analysable    INTEGER NOT NULL DEFAULT 1 CHECK (analysable IN (0, 1)),
        care_flag     INTEGER NOT NULL DEFAULT 0 CHECK (care_flag IN (0, 1)),
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL,
        deleted_at    TEXT
      );
      CREATE INDEX posts_workspace_created_idx ON posts (workspace_id, created_at DESC);

      CREATE TABLE post_media (
        id           TEXT PRIMARY KEY,
        post_id      TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
        kind         TEXT NOT NULL CHECK (kind IN ('image','audio','video')),
        path         TEXT NOT NULL,
        mime         TEXT NOT NULL,
        bytes        INTEGER NOT NULL,
        width        INTEGER,
        height       INTEGER,
        duration_ms  INTEGER,
        alt_text     TEXT,
        position     INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX post_media_post_idx ON post_media (post_id, position);

      CREATE TABLE engine_runs (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        trigger       TEXT NOT NULL CHECK (trigger IN ('check_in','reaction','manual','policy')),
        slot          TEXT NOT NULL,
        post_id       TEXT REFERENCES posts(id) ON DELETE SET NULL,
        provider      TEXT,
        model         TEXT,
        status        TEXT NOT NULL CHECK (status IN ('running','succeeded','failed','skipped')),
        output        TEXT,
        error_code    TEXT,
        error_message TEXT,
        input_tokens  INTEGER,
        output_tokens INTEGER,
        started_at    TEXT NOT NULL,
        finished_at   TEXT,
        duration_ms   INTEGER
      );
      CREATE UNIQUE INDEX engine_runs_slot_idx ON engine_runs (workspace_id, slot);
      CREATE INDEX engine_runs_started_idx ON engine_runs (workspace_id, started_at DESC);

      CREATE TABLE suggestions (
        id             TEXT PRIMARY KEY,
        workspace_id   TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        run_id         TEXT REFERENCES engine_runs(id) ON DELETE SET NULL,
        body           TEXT NOT NULL,
        action_kind    TEXT NOT NULL DEFAULT 'none' CHECK (action_kind IN ('task','objective','plan','none')),
        action_payload TEXT,
        confidence     TEXT NOT NULL CHECK (confidence IN ('tentative','fairly','sure')),
        status         TEXT NOT NULL DEFAULT 'shown' CHECK (status IN ('shown','done','snoozed','dismissed','expired')),
        snoozed_until  TEXT,
        created_at     TEXT NOT NULL
      );
      CREATE INDEX suggestions_status_created_idx ON suggestions (workspace_id, status, created_at DESC);

      CREATE TABLE suggestion_sources (
        suggestion_id TEXT NOT NULL REFERENCES suggestions(id) ON DELETE CASCADE,
        source_kind   TEXT NOT NULL CHECK (source_kind IN ('post','objective','task','project','run','insight')),
        source_id     TEXT NOT NULL,
        PRIMARY KEY (suggestion_id, source_kind, source_id)
      );
      CREATE INDEX suggestion_sources_source_idx ON suggestion_sources (source_kind, source_id);

      CREATE TABLE engine_insights (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        statement     TEXT NOT NULL,
        source_kind   TEXT NOT NULL,
        confidence    TEXT NOT NULL CHECK (confidence IN ('tentative','fairly','sure')),
        origin        TEXT NOT NULL CHECK (origin IN ('inferred','edited','stated')),
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL,
        deleted_at    TEXT
      );
      CREATE INDEX engine_insights_workspace_idx ON engine_insights (workspace_id, updated_at DESC);

      CREATE TABLE suggestion_feedback (
        id            TEXT PRIMARY KEY,
        suggestion_id TEXT NOT NULL REFERENCES suggestions(id) ON DELETE CASCADE,
        verdict       TEXT NOT NULL CHECK (verdict IN ('done','not_now','not_helpful')),
        reason        TEXT CHECK (reason IN ('wrong','timing','too_personal')),
        created_at    TEXT NOT NULL
      );

      CREATE TABLE engine_policies (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        description   TEXT NOT NULL,
        action_kind   TEXT NOT NULL,
        parameters    TEXT NOT NULL DEFAULT '{}',
        schedule      TEXT NOT NULL,
        daily_limit   INTEGER NOT NULL DEFAULT 1 CHECK (daily_limit BETWEEN 1 AND 10),
        enabled       INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL
      );

      CREATE TABLE engine_actions (
        id            TEXT PRIMARY KEY,
        workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        tier          TEXT NOT NULL CHECK (tier IN ('autonomous','policy')),
        policy_id     TEXT REFERENCES engine_policies(id) ON DELETE SET NULL,
        kind          TEXT NOT NULL,
        summary       TEXT NOT NULL,
        reason        TEXT NOT NULL,
        sources       TEXT NOT NULL DEFAULT '[]',
        undo          TEXT,
        undone_at     TEXT,
        run_id        TEXT REFERENCES engine_runs(id) ON DELETE SET NULL,
        created_at    TEXT NOT NULL
      );
      CREATE INDEX engine_actions_workspace_idx ON engine_actions (workspace_id, created_at DESC);

      CREATE TABLE approval_requests (
        id              TEXT PRIMARY KEY,
        workspace_id    TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        action_id       TEXT NOT NULL,
        payload         TEXT NOT NULL,
        summary         TEXT NOT NULL,
        leaves_machine  INTEGER NOT NULL DEFAULT 0 CHECK (leaves_machine IN (0, 1)),
        reason          TEXT NOT NULL,
        sources         TEXT NOT NULL DEFAULT '[]',
        status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined','expired')),
        outcome         TEXT,
        decided_at      TEXT,
        created_at      TEXT NOT NULL
      );
      CREATE INDEX approval_requests_status_idx ON approval_requests (workspace_id, status, created_at DESC);

      CREATE TABLE engine_consent (
        workspace_id      TEXT PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
        posts             INTEGER NOT NULL DEFAULT 1 CHECK (posts IN (0, 1)),
        thoughts_diary    INTEGER NOT NULL DEFAULT 1 CHECK (thoughts_diary IN (0, 1)),
        tasks_objectives  INTEGER NOT NULL DEFAULT 1 CHECK (tasks_objectives IN (0, 1)),
        runs              INTEGER NOT NULL DEFAULT 1 CHECK (runs IN (0, 1)),
        activity          INTEGER NOT NULL DEFAULT 1 CHECK (activity IN (0, 1)),
        paused_until      TEXT,
        frequency         TEXT NOT NULL DEFAULT 'normal' CHECK (frequency IN ('off','low','normal','high')),
        quiet_start       TEXT NOT NULL DEFAULT '21:00',
        quiet_end         TEXT NOT NULL DEFAULT '07:00',
        check_in_times    TEXT NOT NULL DEFAULT '["08:00","13:00","18:00"]',
        reactions         INTEGER NOT NULL DEFAULT 1 CHECK (reactions IN (0, 1)),
        max_cards         INTEGER NOT NULL DEFAULT 2 CHECK (max_cards BETWEEN 1 AND 2),
        cloud_sources     TEXT NOT NULL DEFAULT '[]',
        first_run_seen_at TEXT,
        created_at        TEXT,
        updated_at        TEXT
      );

      ALTER TABLE agent_runs ADD COLUMN actor TEXT NOT NULL DEFAULT 'owner' CHECK (actor IN ('owner','engine'));
      ALTER TABLE agent_runs ADD COLUMN policy_id TEXT;
    `,
  },
  {
    // Linking this engine to the owner's City account (docs/social/phase-5-plan.md, step 5). One new table;
    // nothing that exists changes. The token proves which engine this is: it is never shown, logged or sent
    // to a model, and either side can cancel it.
    version: 7,
    name: "city_link",
    sql: `
      CREATE TABLE city_link (
        workspace_id     TEXT PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
        address          TEXT NOT NULL,
        handle           TEXT NOT NULL,
        engine_name      TEXT NOT NULL,
        token            TEXT NOT NULL,
        linked_at        TEXT NOT NULL,
        last_checked_at  TEXT NOT NULL
      );
    `,
  },
];

export const LATEST_SCHEMA_VERSION = migrations[migrations.length - 1].version;

/** Applies pending migrations. `upTo` exists for tests that need an older schema; the app always migrates fully. */
export function migrate(db: DatabaseSync, upTo: number = LATEST_SCHEMA_VERSION): void {
  const row = db.prepare("PRAGMA user_version").get();
  const current = Number(row?.user_version ?? 0);

  for (const migration of migrations) {
    if (migration.version <= current || migration.version > upTo) continue;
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
