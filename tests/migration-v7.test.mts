// Migration v7 (linking to a City account) and the backup made before any migration: one new table, every existing
// row unchanged; a checked copy of the old database first; and no change at all when that copy can't be made.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, describe, it } from "node:test";
import { backUpBeforeMigrating } from "@/server/db/backup";
import { LATEST_SCHEMA_VERSION, migrate } from "@/server/db/migrations";

let dir = "";
before(() => { dir = mkdtempSync(path.join(tmpdir(), "ee-migration-v7-")); });
after(() => rmSync(dir, { recursive: true, force: true }));

const version = (db: DatabaseSync) => Number(db.prepare("PRAGMA user_version").get()?.user_version);
const tables = (db: DatabaseSync) => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r) => String(r.name));
const everything = (db: DatabaseSync, names: string[]) => Object.fromEntries(names.map((t) => [t, db.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));

/** A v6 database with a post in it, in a folder of its own. */
function v6(name: string) {
  const file = path.join(dir, name, "engine.sqlite");
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON");
  migrate(db, 6);
  const now = "2026-12-26T10:00:00.000Z";
  db.prepare("INSERT INTO posts (id, workspace_id, kind, body, created_at, updated_at) VALUES ('x1','personal','thought','Kept exactly',?,?)").run(now, now);
  return { db, file, backups: path.join(dir, name, "backups") };
}

describe("migration v7", () => {
  it("adds one table and changes nothing else", () => {
    assert.equal(LATEST_SCHEMA_VERSION, 7);
    const { db } = v6("adds");
    const old = tables(db);
    const rows = everything(db, old);
    migrate(db);
    assert.equal(version(db), 7);
    assert.deepEqual(tables(db).filter((t) => !old.includes(t)), ["city_link"]);
    assert.deepEqual(everything(db, old), rows);
    db.close();
  });
});

describe("the backup before a migration", () => {
  it("is a complete copy of the old database, made before anything changes", () => {
    const { db, file, backups } = v6("copy");
    const rows = everything(db, tables(db));
    const copy = backUpBeforeMigrating(db, file, new Date("2026-12-26T21:30:05Z"));
    assert.equal(copy, path.join(backups, "engine.before-v7.2026-12-26T21-30-05.sqlite"));
    migrate(db);
    const old = new DatabaseSync(copy!, { readOnly: true });
    assert.equal(version(old), 6);
    assert.deepEqual(everything(old, tables(old)), rows);
    old.close();
    db.close();
  });
  it("is made only when the structure is about to change", () => {
    const fresh = new DatabaseSync(path.join(dir, "fresh.sqlite"));
    assert.equal(backUpBeforeMigrating(fresh, path.join(dir, "fresh.sqlite")), null);
    migrate(fresh);
    assert.equal(backUpBeforeMigrating(fresh, path.join(dir, "fresh.sqlite")), null);
    fresh.close();
  });
  it("stops everything if the copy can't be made, and never replaces an older backup", () => {
    const blocked = v6("blocked");
    writeFileSync(blocked.backups, "a file where the folder should be");
    assert.throws(() => backUpBeforeMigrating(blocked.db, blocked.file), /Nothing has changed/);
    assert.equal(version(blocked.db), 6);
    blocked.db.close();
    const twice = v6("twice");
    const now = new Date("2026-12-26T21:30:05Z");
    backUpBeforeMigrating(twice.db, twice.file, now);
    assert.throws(() => backUpBeforeMigrating(twice.db, twice.file, now), /Nothing has changed/);
    assert.equal(readdirSync(twice.backups).length, 1);
    twice.db.close();
  });
  it("happens by itself when the app opens an older database", async () => {
    const { db, file, backups } = v6("app");
    db.close();
    const saved = process.env.EVOLUTION_ENGINE_DB_PATH;
    process.env.EVOLUTION_ENGINE_DB_PATH = file;
    try {
      const { getDb } = await import("@/server/db/connection");
      const live = getDb();
      assert.equal(version(live), 7);
      assert.equal(live.prepare("SELECT body FROM posts").get()?.body, "Kept exactly");
      live.close();
      assert.equal(readdirSync(backups).length, 1);
    } finally {
      if (saved === undefined) delete process.env.EVOLUTION_ENGINE_DB_PATH;
      else process.env.EVOLUTION_ENGINE_DB_PATH = saved;
    }
  });
});
