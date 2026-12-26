import "server-only";
import type { Db } from "./db";
import { fingerprint } from "./secrets";

const HOUR = 3_600;
const DAY = 86_400;

/** How often one thing may happen. `emailsToday` keeps us under the free plan's 100 a day; nothing upgrades by itself. */
export const LIMITS = {
  openInvitation: { max: 30, seconds: HOUR },
  codePerEmail: { max: 5, seconds: HOUR },
  codePerAddress: { max: 20, seconds: HOUR },
  tryCodePerEmail: { max: 10, seconds: HOUR },
  tryCodePerAddress: { max: 30, seconds: HOUR },
  passkeyPerAddress: { max: 60, seconds: HOUR },
  emailsToday: { max: 95, seconds: DAY },
  enginePerAddress: { max: 60, seconds: HOUR },
  linkCode: { max: 10, seconds: HOUR },
  post: { max: 20, seconds: HOUR },
  note: { max: 20, seconds: HOUR },
  report: { max: 20, seconds: DAY },
  roomChange: { max: 30, seconds: HOUR },
  invite: { max: 20, seconds: DAY },
} as const;

/** Counts one attempt and says whether it is still within the limit. One statement, so two at once can't both slip through. */
export async function allow(db: Db, limit: keyof typeof LIMITS, who: string): Promise<boolean> {
  const { max, seconds } = LIMITS[limit];
  const { rows } = await db.query<{ count: number }>(
    `INSERT INTO rate_limit AS r (key, count, resets_at) VALUES ($1, 1, now() + make_interval(secs => $2))
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN r.resets_at <= now() THEN 1 ELSE r.count + 1 END,
       resets_at = CASE WHEN r.resets_at <= now() THEN now() + make_interval(secs => $2) ELSE r.resets_at END
     RETURNING count`,
    [fingerprint("limit", `${limit}:${who}`), seconds],
  );
  return rows[0].count <= max;
}

/**
 * The visitor's network address, for limits only (never stored as is). Only the part our own proxy added
 * can be trusted: anything before it was written by the visitor.
 */
export function networkAddress(forwardedFor: string | null, hops: number): string {
  if (hops === 0) return "this-computer";
  const parts = (forwardedFor ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  return parts[parts.length - hops] ?? "unknown";
}
