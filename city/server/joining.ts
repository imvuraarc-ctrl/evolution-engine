import "server-only";
import { checkAge, OUTSIDE_US, STATES } from "@/lib/domain/joining";
import type { Db } from "./db";
import { fingerprint, newToken } from "./secrets";

/** From an invitation to an account (docs/social/phase-5-plan.md §2). Pure steps on the database; no cookies here. */

export const INVITATION_DAYS = 14;
const TICKET_SECONDS = 3_600;

const OPEN_INVITATION = "used_at IS NULL AND revoked_at IS NULL AND expires_at > now()";

/** A single-use invitation. The link's secret is returned once and never stored. */
export async function createInvitation(db: Db, label: string): Promise<string> {
  const token = newToken();
  await db.query("INSERT INTO invitation (token_hash, label, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))", [
    fingerprint("invitation", token),
    label.trim().slice(0, 60) || "Guest",
    INVITATION_DAYS,
  ]);
  return token;
}

export const invitationLink = (token: string, publicUrl: URL) => `${new URL("/join", publicUrl)}#${token}`;

export type Invitation = { id: string; label: string; createdAt: Date; expiresAt: Date; state: "waiting" | "used" | "cancelled" | "expired" };

export async function listInvitations(db: Db): Promise<Invitation[]> {
  const { rows } = await db.query<Invitation>(
    `SELECT id, label, created_at AS "createdAt", expires_at AS "expiresAt",
       CASE WHEN used_at IS NOT NULL THEN 'used' WHEN revoked_at IS NOT NULL THEN 'cancelled' WHEN expires_at <= now() THEN 'expired' ELSE 'waiting' END AS state
     FROM invitation ORDER BY created_at DESC LIMIT 100`,
  );
  return rows;
}

export async function cancelInvitation(db: Db, id: string): Promise<void> {
  await db.query(`UPDATE invitation SET revoked_at = now() WHERE id = $1 AND ${OPEN_INVITATION}`, [id]);
}

/** Opening a good invitation gives this browser a ticket for the next hour. The invitation is not used up yet. */
export async function openInvitation(db: Db, token: string): Promise<string | null> {
  const ticket = newToken();
  const { rowCount } = await db.query(
    `INSERT INTO join_ticket (token_hash, invitation_id, expires_at)
     SELECT $1, id, now() + make_interval(secs => $2) FROM invitation WHERE token_hash = $3 AND ${OPEN_INVITATION}`,
    [fingerprint("ticket", ticket), TICKET_SECONDS, fingerprint("invitation", token)],
  );
  return rowCount ? ticket : null;
}

export type TicketStep = "questions" | "email";

export async function ticketStep(db: Db, ticket: string | undefined): Promise<TicketStep | null> {
  if (!ticket) return null;
  const { rows } = await db.query<{ adult: boolean }>(
    `SELECT t.adult_confirmed_at IS NOT NULL AS adult FROM join_ticket t JOIN invitation i ON i.id = t.invitation_id
     WHERE t.token_hash = $1 AND t.expires_at > now() AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now()`,
    [fingerprint("ticket", ticket)],
  );
  return rows[0] ? (rows[0].adult ? "email" : "questions") : null;
}

/** Today in Hawaii, the last US state to reach a new day, so nobody is let in hours before their birthday. */
function todayForAges(now: Date): Date {
  const h = new Date(now.getTime() - 10 * 3_600_000);
  return new Date(h.getUTCFullYear(), h.getUTCMonth(), h.getUTCDate());
}

/**
 * The two questions. The answers are looked at here and nowhere else: only "18 or older, confirmed now" is kept.
 * A refusal ends the invitation too, so nobody can try again with another birthday; the owner can make a new one.
 */
export async function answerQuestions(db: Db, ticket: string, answers: { month: number; day: number; year: number; state: string }, now = new Date()): Promise<"ok" | "refused" | "invalid"> {
  const age = checkAge(answers.month, answers.day, answers.year, todayForAges(now));
  if (age === "invalid" || !(answers.state === OUTSIDE_US || STATES.includes(answers.state))) return "invalid";
  const hash = fingerprint("ticket", ticket);
  if (age === "refused" || answers.state === OUTSIDE_US) {
    await db.query("UPDATE invitation SET revoked_at = now() WHERE used_at IS NULL AND id = (SELECT invitation_id FROM join_ticket WHERE token_hash = $1)", [hash]);
    await db.query("DELETE FROM join_ticket WHERE token_hash = $1", [hash]);
    return "refused";
  }
  await db.query("UPDATE join_ticket SET adult_confirmed_at = now() WHERE token_hash = $1 AND expires_at > now()", [hash]);
  return "ok";
}

export function cleanEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\]]+\.[a-z0-9-]{2,}$/.test(email) ? email : null;
}

/** Ties an email address to the ticket, so the code sent there may open an account. */
export async function setTicketEmail(db: Db, ticket: string, email: string): Promise<boolean> {
  const { rowCount } = await db.query("UPDATE join_ticket SET email = $2 WHERE token_hash = $1 AND adult_confirmed_at IS NOT NULL AND expires_at > now()", [fingerprint("ticket", ticket), email]);
  return rowCount === 1;
}

/** Whether a code may be sent: to somebody with an active account, or part-way through joining. Nobody is told which. */
export async function maySendCode(db: Db, email: string): Promise<boolean> {
  const { rowCount } = await db.query(
    `SELECT 1 FROM "user" WHERE email = $1 AND status = 'active'
     UNION ALL
     SELECT 1 FROM join_ticket t JOIN invitation i ON i.id = t.invitation_id
     WHERE t.email = $1 AND t.adult_confirmed_at IS NOT NULL AND t.expires_at > now() AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now()
       AND NOT EXISTS (SELECT 1 FROM "user" WHERE email = $1)
     LIMIT 1`,
    [email],
  );
  return (rowCount ?? 0) > 0;
}

/**
 * Uses up the invitation for this email address, once, and returns when its owner confirmed being an adult.
 * This is the only door to a new account: with no matching ticket there is none.
 */
export async function claimInvitation(db: Db, email: string): Promise<Date | null> {
  const { rows } = await db.query<{ adult: Date }>(
    `WITH ticket AS (
       SELECT t.invitation_id, t.adult_confirmed_at FROM join_ticket t JOIN invitation i ON i.id = t.invitation_id
       WHERE t.email = $1 AND t.adult_confirmed_at IS NOT NULL AND t.expires_at > now() AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now()
       ORDER BY t.expires_at DESC LIMIT 1)
     UPDATE invitation i SET used_at = now() FROM ticket
     WHERE i.id = ticket.invitation_id AND i.used_at IS NULL AND i.revoked_at IS NULL
     RETURNING ticket.adult_confirmed_at AS adult`,
    [email],
  );
  return rows[0]?.adult ?? null;
}

/** The account exists: note who used the invitation and forget everybody's ticket for it. */
export async function finishJoining(db: Db, email: string, userId: string): Promise<void> {
  await db.query("UPDATE invitation SET used_by = $2 WHERE used_by IS NULL AND used_at IS NOT NULL AND id IN (SELECT invitation_id FROM join_ticket WHERE email = $1)", [email, userId]);
  await db.query("DELETE FROM join_ticket WHERE invitation_id IN (SELECT id FROM invitation WHERE used_by = $1)", [userId]);
}

/**
 * Gives back invitations that were claimed but never became an account (the database stopped half-way, say).
 * The minute's wait leaves an account being made right now alone.
 */
export async function releaseInvitations(db: Db): Promise<void> {
  await db.query("UPDATE invitation i SET used_at = NULL WHERE used_by IS NULL AND used_at < now() - interval '1 minute' AND EXISTS (SELECT 1 FROM join_ticket t WHERE t.invitation_id = i.id)");
}
