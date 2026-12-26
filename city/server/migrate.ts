import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { transaction } from "./db";

/** Used by `npm run migrate` and the tests only; the running app never changes its own tables. */
const MIGRATIONS = path.join(import.meta.dirname, "migrations");

/** Applies each numbered .sql file once, in order, each in its own transaction. Two runs at once wait for each other. */
export async function migrate(): Promise<string[]> {
  const applied: string[] = [];
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    const ran = await transaction(async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(20261226)");
      await db.query("CREATE TABLE IF NOT EXISTS migration (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
      if ((await db.query("SELECT 1 FROM migration WHERE name = $1", [file])).rowCount) return false;
      await db.query(readFileSync(path.join(MIGRATIONS, file), "utf8"));
      await db.query("INSERT INTO migration (name) VALUES ($1)", [file]);
      return true;
    });
    if (ran) applied.push(file);
  }
  return applied;
}
