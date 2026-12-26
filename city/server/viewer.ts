import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { config } from "./config";
import { pool } from "./db";
import { networkAddress } from "./limits";
import type { Member } from "./rooms";

/** Who is asking. Every page and action starts here; nothing trusts a name or id sent by the browser. */

export type Viewer = { id: string; email: string; owner: boolean; room: { handle: string; name: string } | null };

export const viewer = cache(async (): Promise<Viewer | null> => {
  const session = await auth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const { rows } = await pool().query<{ email: string; handle: string | null; name: string | null }>(
    `SELECT u.email, r.handle, r.name FROM "user" u LEFT JOIN room r ON r.user_id = u.id WHERE u.id = $1 AND u.status = 'active'`,
    [session.user.id],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: session.user.id,
    email: row.email,
    owner: config().ownerEmails.has(row.email),
    room: row.handle && row.name ? { handle: row.handle, name: row.name } : null,
  };
});

/** Somebody signed in with a Room; anybody else is sent to the step they are at. */
export async function member(): Promise<Member> {
  const found = await viewer();
  if (!found) redirect("/signin");
  if (!found.room) redirect("/welcome");
  return { id: found.id, email: found.email, owner: found.owner, handle: found.room.handle, roomName: found.room.name };
}

export async function visitorAddress(): Promise<string> {
  return networkAddress((await headers()).get("x-forwarded-for"), config().proxyHops);
}

const TICKET_COOKIE = "city_join";
export async function readTicket(): Promise<string | undefined> {
  return (await cookies()).get(TICKET_COOKIE)?.value;
}
export async function writeTicket(ticket: string | null): Promise<void> {
  const jar = await cookies();
  if (ticket === null) jar.delete(TICKET_COOKIE);
  else jar.set(TICKET_COOKIE, ticket, { httpOnly: true, sameSite: "lax", secure: config().secure, path: "/", maxAge: 3_600 });
}
