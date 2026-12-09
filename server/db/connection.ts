import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { LATEST_SCHEMA_VERSION, migrate } from "./migrations";

/**
 * Local SQLite storage via Node's built-in `node:sqlite` (no npm package,
 * no external service). The file lives in `.data/` (git-ignored) unless
 * `EVOLUTION_ENGINE_DB_PATH` points elsewhere.
 *
 * Only `server/` modules may import this file. Swapping to PostgreSQL later
 * means replacing this module and the repositories — not the UI.
 */
function resolveDatabasePath(): string {
  const configured = process.env.EVOLUTION_ENGINE_DB_PATH?.trim();
  return configured
    ? path.resolve(configured)
    : path.join(process.cwd(), ".data", "evolution-engine.sqlite");
}

function open(): DatabaseSync {
  const file = resolveDatabasePath();
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  migrate(db);
  return db;
}

// Reuse one connection per server process (and across dev hot reloads).
const globalForDb = globalThis as typeof globalThis & {
  __evolutionEngineDb?: DatabaseSync;
  __evolutionEngineSchema?: number;
};

export function getDb(): DatabaseSync {
  if (!globalForDb.__evolutionEngineDb?.isOpen) {
    globalForDb.__evolutionEngineDb = open();
    globalForDb.__evolutionEngineSchema = LATEST_SCHEMA_VERSION;
  } else if (globalForDb.__evolutionEngineSchema !== LATEST_SCHEMA_VERSION) {
    // A hot reload brought new migrations into an already-open connection.
    migrate(globalForDb.__evolutionEngineDb);
    globalForDb.__evolutionEngineSchema = LATEST_SCHEMA_VERSION;
  }
  return globalForDb.__evolutionEngineDb;
}

/** Runs `work` atomically: every write inside commits together or not at all. */
export function transaction<T>(work: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
