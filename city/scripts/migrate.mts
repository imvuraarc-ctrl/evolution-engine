// npm run migrate: brings the City's database up to date. Safe to run again.
import { pool } from "@city/server/db";
import { migrate } from "@city/server/migrate";
const applied = await migrate();
console.log(applied.length ? `Applied: ${applied.join(", ")}` : "The database is up to date.");
await pool().end();
