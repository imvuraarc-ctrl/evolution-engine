// Part of `npm run try`: brings the trial database up to date and, while nobody has joined, prints an invitation.
import { config } from "@city/server/config";
import { pool } from "@city/server/db";
import { createInvitation, invitationLink } from "@city/server/joining";
import { migrate } from "@city/server/migrate";
import { openPool } from "./pglite-pool.mjs";

(globalThis as { cityPool?: unknown }).cityPool = await openPool(process.argv[2]);
await migrate();
const { rowCount } = await pool().query('SELECT 1 FROM "user" LIMIT 1');
console.log(rowCount ? `Welcome back. Sign in at ${config().publicUrl.origin}` : `Join with this link, and the email address ${[...config().ownerEmails][0]}:\n\n  ${invitationLink(await createInvitation(pool(), "You"), config().publicUrl)}\n`);
await pool().end();
