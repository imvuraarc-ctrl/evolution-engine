// Migration v6 (Home & the engine's voice): on a fresh database every new
// table exists with its defaults; upgrading a v5 database that already holds
// rows leaves those rows exactly as they were (additive only), gives old agent
// runs the "owner" actor, and the new constraints hold (private posts only, one
// run per slot). Temporary files only; never the main database.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, describe, it } from "node:test";
import { LATEST_SCHEMA_VERSION, migrate } from "@/server/db/migrations";

let dir = "";
before(() => {
  dir = mkdtempSync(path.join(tmpdir(), "ee-migration-v6-"));
});
after(() => rmSync(dir, { recursive: true, force: true }));

function open(name: string): DatabaseSync {
  const db = new DatabaseSync(path.join(dir, name));
  db.exec("PRAGMA foreign_keys = ON");
  return db;
}

const NEW_TABLES = [
  "posts",
  "post_media",
  "engine_runs",
  "suggestions",
  "suggestion_sources",
  "engine_insights",
  "suggestion_feedback",
  "engine_policies",
  "engine_actions",
  "approval_requests",
  "engine_consent",
];

const tables = (db: DatabaseSync) => new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => String(r.name)));
const version = (db: DatabaseSync) => Number(db.prepare("PRAGMA user_version").get()?.user_version);

/** Every row of every table that existed at v5, for a before/after comparison. */
function snapshot(db: DatabaseSync, names: string[]) {
  return Object.fromEntries(names.map((t) => [t, db.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));
}

describe("migration v6", () => {
  it("is the latest version and creates every table of the design", () => {
    assert.equal(LATEST_SCHEMA_VERSION, 6);
    const db = open("fresh.sqlite");
    migrate(db);
    assert.equal(version(db), 6);
    const have = tables(db);
    for (const t of NEW_TABLES) assert.ok(have.has(t), `missing table ${t}`);
    const runColumns = db.prepare("PRAGMA table_info(agent_runs)").all().map((c) => String(c.name));
    assert.ok(runColumns.includes("actor") && runColumns.includes("policy_id"));
    db.close();
  });

  it("upgrades a v5 database with rows, leaving every existing row unchanged", () => {
    const db = open("v5.sqlite");
    migrate(db, 5);
    assert.equal(version(db), 5);
    const now = "2026-12-01T10:00:00.000Z";
    db.prepare("INSERT INTO projects (id, workspace_id, name, description, status, created_at, updated_at) VALUES ('p1','personal','Garden','Beds','active',?,?)").run(now, now);
    db.prepare(
      "INSERT INTO objectives (id, workspace_id, project_id, title, description, status, priority, deadline, created_at, updated_at) VALUES ('o1','personal','p1','Plant','', 'in_progress','high','2026-12-20',?,?)",
    ).run(now, now);
    db.prepare(
      "INSERT INTO agents (id, workspace_id, name, role, instructions, provider, model, status, created_at, updated_at) VALUES ('a1','personal','Writer','researcher','Write.','default',NULL,'active',?,?)",
    ).run(now, now);
    db.prepare(
      "INSERT INTO agent_tasks (id, workspace_id, title, description, agent_id, project_id, objective_id, priority, status, attempts, created_by, created_at, updated_at) VALUES ('t1','personal','Draft','Do it','a1','p1','o1','medium','completed',1,'user:local-user',?,?)",
    ).run(now, now);
    db.prepare(
      "INSERT INTO agent_runs (id, workspace_id, task_id, agent_id, purpose, provider, model, status, triggered_by, input_tokens, output_tokens, started_at, finished_at) VALUES ('r1','personal','t1','a1','task','local','qwen2.5:3b','succeeded','user:local-user',120,80,?,?)",
    ).run(now, now);
    const old = [...tables(db)].filter((t) => !t.startsWith("sqlite_"));
    const before = snapshot(db, old);

    migrate(db);
    assert.equal(version(db), 6);
    const afterRows = snapshot(db, old);
    for (const t of old) {
      if (t === "agent_runs") continue;
      assert.deepEqual(afterRows[t], before[t], `rows of ${t} changed`);
    }
    // agent_runs keeps every value and gains the two new columns.
    const [run] = afterRows.agent_runs as Record<string, unknown>[];
    const [was] = before.agent_runs as Record<string, unknown>[];
    for (const [key, value] of Object.entries(was)) assert.deepEqual(run[key], value, `agent_runs.${key} changed`);
    assert.equal(run.actor, "owner");
    assert.equal(run.policy_id, null);
    // Running it again changes nothing.
    migrate(db);
    assert.equal(version(db), 6);
    db.close();
  });

  it("enforces the new rules: private posts only, one run per slot", () => {
    const db = open("rules.sqlite");
    migrate(db);
    const now = new Date().toISOString();
    db.prepare("INSERT INTO posts (id, workspace_id, kind, body, created_at, updated_at) VALUES ('x1','personal','thought','hi',?,?)").run(now, now);
    const post = db.prepare("SELECT visibility, analysable, care_flag FROM posts WHERE id = 'x1'").get();
    assert.deepEqual({ ...post }, { visibility: "private", analysable: 1, care_flag: 0 });
    assert.throws(() => db.prepare("INSERT INTO posts (id, workspace_id, kind, body, visibility, created_at, updated_at) VALUES ('x2','personal','thought','hi','public',?,?)").run(now, now));
    assert.throws(() => db.prepare("INSERT INTO posts (id, workspace_id, kind, body, created_at, updated_at) VALUES ('x3','personal','script','hi',?,?)").run(now, now));

    const run = db.prepare("INSERT INTO engine_runs (id, workspace_id, trigger, slot, status, started_at) VALUES (?, 'personal', 'check_in', 'check_in:2026-12-12T08:00', 'running', ?)");
    run.run("e1", now);
    assert.throws(() => run.run("e2", now), /UNIQUE/);

    db.prepare("INSERT INTO engine_consent (workspace_id) VALUES ('personal')").run();
    const consent = db.prepare("SELECT posts, thoughts_diary, frequency, quiet_start, quiet_end, check_in_times, reactions, max_cards, paused_until FROM engine_consent").get();
    assert.deepEqual(
      { ...consent },
      { posts: 1, thoughts_diary: 1, frequency: "normal", quiet_start: "21:00", quiet_end: "07:00", check_in_times: '["08:00","13:00","18:00"]', reactions: 1, max_cards: 2, paused_until: null },
    );
    db.close();
  });
});
