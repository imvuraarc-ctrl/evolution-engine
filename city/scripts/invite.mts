// npm run invite -- "Name": prints one single-use invitation link. Needed for the very first account; after
// that the owner can invite from the app.
import { config } from "@city/server/config";
import { pool } from "@city/server/db";
import { createInvitation, INVITATION_DAYS, invitationLink } from "@city/server/joining";
const token = await createInvitation(pool(), process.argv[2] ?? "First account");
console.log(`${invitationLink(token, config().publicUrl)}\nWorks once, for ${INVITATION_DAYS} days.`);
await pool().end();
