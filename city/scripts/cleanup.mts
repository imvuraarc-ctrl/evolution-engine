// npm run cleanup: the nightly job. Removes whatever has expired.
import { pool } from "@city/server/db";
import { cleanUp } from "@city/server/sharing";
console.log(JSON.stringify(await cleanUp(pool())));
await pool().end();
