// Creates an empty database at schema v5 (the version before Home and the engine), so every e2e run
// starts the way the owner's upgrade did: the app migrates it to the latest version on first use.
// Usage: node --import ./tests/support/register.mjs e2e/support/make-v5-database.mts <file>
import { DatabaseSync } from "node:sqlite";
import { migrate } from "../../server/db/migrations";

const file = process.argv[2];
if (!file) throw new Error("Give the database file to create.");
const db = new DatabaseSync(file);
migrate(db, 5);
const version = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
db.close();
if (version !== 5) throw new Error(`Expected schema v5, got v${version}.`);
console.log(`Created a v5 database for this run: ${file}`);
