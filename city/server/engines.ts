import "server-only";
import { randomInt } from "node:crypto";
import { cleanLinkCode, LINK_CODE_ALPHABET, LINK_CODE_LENGTH } from "@/lib/domain/city-link";
import { transaction, type Db } from "./db";
import { cleanText, isId, type Outcome } from "./rooms";
import { fingerprint, newToken } from "./secrets";

/**
 * Engines linked to an account. A link only proves that an engine belongs to somebody: it can ask who that is
 * and unlink itself, nothing else. It can't publish, read Rooms or act for the person.
 */

export const LINK_MINUTES = 10;
export const MAX_ENGINES = 5;

export type LinkedEngine = { id: string; name: string; linkedAt: Date; lastSeenAt: Date };

/** A new code, shown once. An earlier unused one stops working. */
export async function createLinkCode(db: Db, userId: string): Promise<string> {
  const code = Array.from({ length: LINK_CODE_LENGTH }, () => LINK_CODE_ALPHABET[randomInt(LINK_CODE_ALPHABET.length)]).join("");
  await db.query(
    `INSERT INTO link_code (user_id, code_hash, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))
     ON CONFLICT (user_id) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at`,
    [userId, fingerprint("link", code), LINK_MINUTES],
  );
  return code;
}

export type LinkResult = { ok: true; token: string; handle: string } | { ok: false; message: string };

/** The engine hands in the code and gets its own token. The code is used up whatever happens next. */
export async function linkEngine(input: { code: unknown; name: unknown }): Promise<LinkResult> {
  const code = cleanLinkCode(input.code);
  const name = typeof input.name === "string" ? cleanText(input.name).replace(/\s+/g, " ").slice(0, 40) : "";
  const wrong = { ok: false, message: "That code didn't work. Codes work once, for 10 minutes. Get a new one from your account." } as const;
  if (!code) return wrong;
  return transaction(async (db) => {
    const { rows } = await db.query<{ userId: string; handle: string }>(
      `WITH used AS (DELETE FROM link_code WHERE code_hash = $1 RETURNING user_id, expires_at)
       SELECT r.user_id AS "userId", r.handle FROM used JOIN room r ON r.user_id = used.user_id JOIN "user" u ON u.id = used.user_id
       WHERE used.expires_at > now() AND u.status = 'active'`,
      [fingerprint("link", code)],
    );
    if (!rows[0]) return wrong;
    const { userId, handle } = rows[0];
    // The account row is locked, so two engines at once can't both take the last place.
    await db.query('SELECT 1 FROM "user" WHERE id = $1 FOR UPDATE', [userId]);
    const { rows: have } = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM linked_engine WHERE user_id = $1", [userId]);
    if (have[0].n >= MAX_ENGINES) return { ok: false, message: `An account can have ${MAX_ENGINES} engines. Unlink one first.` };
    const token = newToken();
    await db.query("INSERT INTO linked_engine (user_id, name, token_hash) VALUES ($1, $2, $3)", [userId, name || "My engine", fingerprint("engine", token)]);
    return { ok: true, token, handle };
  });
}

/** Whose engine this is, or null once it was unlinked, the account was suspended, or the account is gone. */
export async function whoseEngine(db: Db, token: string): Promise<{ handle: string } | null> {
  const { rows } = await db.query<{ handle: string }>(
    `UPDATE linked_engine e SET last_seen_at = now() FROM room r, "user" u
     WHERE e.token_hash = $1 AND r.user_id = e.user_id AND u.id = e.user_id AND u.status = 'active' RETURNING r.handle`,
    [fingerprint("engine", token)],
  );
  return rows[0] ?? null;
}

/** The engine unlinks itself. */
export async function unlinkByToken(db: Db, token: string): Promise<void> {
  await db.query("DELETE FROM linked_engine WHERE token_hash = $1", [fingerprint("engine", token)]);
}

export async function listEngines(db: Db, userId: string): Promise<LinkedEngine[]> {
  const { rows } = await db.query<LinkedEngine>('SELECT id, name, created_at AS "linkedAt", last_seen_at AS "lastSeenAt" FROM linked_engine WHERE user_id = $1 ORDER BY created_at', [userId]);
  return rows;
}

/** The person unlinks an engine from their account. */
export async function unlinkEngine(db: Db, userId: string, id: string): Promise<Outcome> {
  const gone = { ok: false, message: "That engine is already unlinked." };
  if (!isId(id)) return gone;
  const { rowCount } = await db.query("DELETE FROM linked_engine WHERE id = $1 AND user_id = $2", [id, userId]);
  return rowCount ? { ok: true, message: "Unlinked." } : gone;
}
