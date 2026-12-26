import "server-only";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { LATEST_SCHEMA_VERSION } from "./migrations";

const versionOf = (db: DatabaseSync) => Number(db.prepare("PRAGMA user_version").get()?.user_version ?? 0);

/**
 * Before the database changes its structure: a complete, checked copy in `backups/` beside it. Returns the copy's
 * path, or null when nothing is about to change. If the copy can't be made or fails its check, this throws and
 * the database is left exactly as it was.
 */
export function backUpBeforeMigrating(db: DatabaseSync, file: string, now = new Date()): string | null {
  const version = versionOf(db);
  if (version === 0 || version >= LATEST_SCHEMA_VERSION) return null;
  const folder = path.join(path.dirname(file), "backups");
  const stamp = now.toISOString().slice(0, 19).replaceAll(":", "-");
  const copy = path.join(folder, `${path.basename(file, path.extname(file))}.before-v${LATEST_SCHEMA_VERSION}.${stamp}.sqlite`);
  let writing = false;
  try {
    mkdirSync(folder, { recursive: true });
    if (existsSync(copy)) throw new Error("a backup from this very second already exists");
    // SQLite writes the copy itself, so it is complete even if something else has the database open.
    writing = true;
    db.prepare("VACUUM INTO ?").run(copy);
    const check = new DatabaseSync(copy, { readOnly: true });
    try {
      if (check.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" || versionOf(check) !== version) throw new Error("the copy failed its check");
    } finally {
      check.close();
    }
    return copy;
  } catch (error) {
    // A half-made copy must never be mistaken for a backup.
    if (writing) rmSync(copy, { force: true });
    throw new Error("The database was not updated, because a backup could not be made first. Nothing has changed.", { cause: error });
  }
}
