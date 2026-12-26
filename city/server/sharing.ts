import "server-only";
import { transaction, type Db } from "./db";
import type { Outcome } from "./rooms";
import { fingerprint } from "./secrets";

/** Everything a person shares, their copy of it, and leaving. */

export type SharedNote = { id: string; body: string; createdAt: Date; roomName: string };

export async function listMyNotes(db: Db, userId: string): Promise<SharedNote[]> {
  const { rows } = await db.query<SharedNote>('SELECT n.id, n.body, n.created_at AS "createdAt", r.name AS "roomName" FROM note n JOIN room r ON r.user_id = n.room_id WHERE n.author_id = $1 ORDER BY n.created_at DESC', [userId]);
  return rows;
}

export type Passkey = { id: string; createdAt: Date | null };
export async function listPasskeys(db: Db, userId: string): Promise<Passkey[]> {
  const { rows } = await db.query<Passkey>('SELECT id, "createdAt" FROM passkey WHERE "userId" = $1 ORDER BY "createdAt"', [userId]);
  return rows;
}

export async function removePasskey(db: Db, userId: string, id: string): Promise<Outcome> {
  const { rowCount } = await db.query('DELETE FROM passkey WHERE id = $1 AND "userId" = $2', [id, userId]);
  return rowCount ? { ok: true, message: "Passkey removed." } : { ok: false, message: "That passkey is already gone." };
}

/** Everything we hold about a person, in one readable file. Reports about them are not included: that would reveal who reported. */
export async function exportAccount(db: Db, userId: string): Promise<Record<string, unknown>> {
  const all = async (sql: string) => (await db.query(sql, [userId])).rows;
  const [account] = await all('SELECT email, "createdAt" AS joined, "adultConfirmedAt" AS "confirmed 18 or older" FROM "user" WHERE id = $1');
  const [room] = await all("SELECT handle, name, story, created_at AS opened FROM room WHERE user_id = $1");
  return {
    about: "Everything Evo Engine's City holds about this account.",
    exportedAt: new Date().toISOString(),
    account,
    room: room ?? null,
    posts: await all("SELECT body, created_at AS published FROM post WHERE user_id = $1 ORDER BY created_at"),
    notesYouLeft: await all("SELECT r.handle AS room, n.body, n.created_at AS written FROM note n JOIN room r ON r.user_id = n.room_id WHERE n.author_id = $1 ORDER BY n.created_at"),
    notesOnYourDoor: await all("SELECT a.handle AS writer, n.body, n.created_at AS written, n.hidden_at IS NOT NULL AS hidden FROM note n JOIN room a ON a.user_id = n.author_id WHERE n.room_id = $1 AND n.removed_at IS NULL ORDER BY n.created_at"),
    passkeys: await all('SELECT "createdAt" AS added FROM passkey WHERE "userId" = $1 ORDER BY "createdAt"'),
    linkedEngines: await all("SELECT name, created_at AS linked, last_seen_at AS \"last seen\" FROM linked_engine WHERE user_id = $1 ORDER BY created_at"),
    peopleYouBlocked: (await all("SELECT r.handle FROM block b JOIN room r ON r.user_id = b.blocked_id WHERE b.blocker_id = $1 ORDER BY r.handle")).map((r) => r.handle),
    reportsYouMade: await all("SELECT category, details, state, created_at AS made FROM report WHERE reporter_id = $1 ORDER BY created_at"),
  };
}

const HANDLE_REST_DAYS = 90;

/**
 * Deletes the account and everything in it. What stays: reports, no longer saying whose they were, and a
 * fingerprint of the handle for 90 days so nobody can pose as this person.
 */
export async function deleteAccount(userId: string, typedHandle: string): Promise<Outcome> {
  return transaction(async (db) => {
    const { rows } = await db.query<{ email: string; handle: string | null }>('SELECT u.email, r.handle FROM "user" u LEFT JOIN room r ON r.user_id = u.id WHERE u.id = $1 FOR UPDATE OF u', [userId]);
    if (!rows[0]) return { ok: false, message: "This account is already gone." };
    const { email, handle } = rows[0];
    if (handle && typedHandle.trim().toLowerCase().replace(/^@/, "") !== handle) return { ok: false, message: `Type ${handle} to confirm.` };
    if (handle) {
      await db.query(
        "INSERT INTO resting_handle (handle_hash, until) VALUES ($1, now() + make_interval(days => $2)) ON CONFLICT (handle_hash) DO UPDATE SET until = excluded.until",
        [fingerprint("handle", handle), HANDLE_REST_DAYS],
      );
    }
    // Unused sign-in codes and half-finished joining name the address too.
    await db.query("DELETE FROM verification WHERE position($1 in identifier) > 0 OR position($2 in value) > 0", [email, userId]);
    await db.query("DELETE FROM join_ticket WHERE email = $1", [email]);
    await db.query("UPDATE report SET target_id = 'deleted' WHERE target_user_id = $1", [userId]);
    await db.query("UPDATE invitation SET label = 'Left' WHERE used_by = $1", [userId]);
    await db.query('DELETE FROM "user" WHERE id = $1', [userId]);
    return { ok: true, message: "Your account and everything in it is gone." };
  });
}

/** The nightly clean-up: whatever has expired, and decided reports after 90 days. */
export async function cleanUp(db: Db): Promise<Record<string, number>> {
  const jobs: Record<string, string> = {
    sessions: 'DELETE FROM session WHERE "expiresAt" <= now()',
    codes: 'DELETE FROM verification WHERE "expiresAt" <= now()',
    joining: "DELETE FROM join_ticket WHERE expires_at <= now()",
    linkCodes: "DELETE FROM link_code WHERE expires_at <= now()",
    limits: "DELETE FROM rate_limit WHERE resets_at <= now()",
    handles: "DELETE FROM resting_handle WHERE until <= now()",
    invitations: "DELETE FROM invitation WHERE used_at IS NULL AND expires_at <= now() - interval '30 days'",
    reports: "DELETE FROM report WHERE state <> 'open' AND decided_at <= now() - interval '90 days'",
  };
  const removed: Record<string, number> = {};
  for (const [name, sql] of Object.entries(jobs)) removed[name] = (await db.query(sql)).rowCount ?? 0;
  return removed;
}
