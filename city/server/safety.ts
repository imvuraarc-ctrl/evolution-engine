import "server-only";
import type { Db } from "./db";
import { transaction } from "./db";
import { GONE, isId, type Outcome } from "./rooms";

/** Blocking, reporting and the owner's review list. */

export const REPORT_CATEGORIES = {
  threat: "A threat or danger",
  personal_information: "Someone's private information",
  sexual: "Sexual content",
  harassment: "Harassment",
  impersonation: "Pretending to be someone",
  spam: "Spam",
  other: "Something else",
} as const;
export type ReportCategory = keyof typeof REPORT_CATEGORIES;
export type TargetKind = "room" | "post" | "note";

const no = (message: string): Outcome => ({ ok: false, message });
const yes = (message: string): Outcome => ({ ok: true, message });

/** Total and silent: from now on the two can't see each other anywhere, and nobody is told. */
export async function block(db: Db, blockerId: string, handle: string): Promise<Outcome> {
  const { rowCount } = await db.query("INSERT INTO block (blocker_id, blocked_id) SELECT $1, user_id FROM room WHERE handle = $2 AND user_id <> $1 ON CONFLICT DO NOTHING", [blockerId, handle]);
  return rowCount ? yes("Blocked. You won't see each other any more, and they aren't told.") : no(GONE);
}

export async function unblock(db: Db, blockerId: string, handle: string): Promise<Outcome> {
  await db.query("DELETE FROM block WHERE blocker_id = $1 AND blocked_id = (SELECT user_id FROM room WHERE handle = $2)", [blockerId, handle]);
  return yes("Unblocked.");
}

export async function listBlocked(db: Db, blockerId: string): Promise<{ handle: string }[]> {
  const { rows } = await db.query("SELECT r.handle FROM block b JOIN room r ON r.user_id = b.blocked_id WHERE b.blocker_id = $1 ORDER BY r.handle", [blockerId]);
  return rows;
}

/** What is being reported, only if the reporter can see it. */
const TARGETS: Record<TargetKind, string> = {
  room: `SELECT r.user_id AS "userId", r.name || E'\\n' || r.story AS text FROM room r WHERE r.handle = $2 AND r.user_id <> $1`,
  post: `SELECT p.user_id AS "userId", p.body AS text FROM post p WHERE p.id = $2::uuid AND p.user_id <> $1 AND p.removed_at IS NULL`,
  note: `SELECT n.author_id AS "userId", n.body AS text FROM note n WHERE n.id = $2::uuid AND n.author_id <> $1 AND n.removed_at IS NULL`,
};

export async function report(db: Db, reporterId: string, input: { kind: string; id: string; category: string; details: string }): Promise<Outcome> {
  if (!Object.hasOwn(TARGETS, input.kind) || (input.kind !== "room" && !isId(input.id))) return no(GONE);
  if (!Object.hasOwn(REPORT_CATEGORIES, input.category)) return no("Choose what is wrong.");
  const kind = input.kind as TargetKind;
  const { rows } = await db.query<{ userId: string; text: string }>(
    `SELECT * FROM (${TARGETS[kind]}) t WHERE NOT EXISTS (SELECT 1 FROM block b WHERE b.blocker_id = t."userId" AND b.blocked_id = $1)`,
    [reporterId, input.id],
  );
  if (!rows[0]) return no(GONE);
  await db.query(
    `INSERT INTO report (reporter_id, target_kind, target_id, target_user_id, target_text, category, details) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING`,
    [reporterId, kind, kind === "room" ? rows[0].userId : input.id, rows[0].userId, rows[0].text, input.category, input.details.trim().slice(0, 500)],
  );
  // A reported note leaves the reporter's own door at once, while it is reviewed.
  if (kind === "note") await db.query("UPDATE note SET hidden_at = now() WHERE id = $1 AND room_id = $2 AND hidden_at IS NULL", [input.id, reporterId]);
  return yes("Reported. A person will look at it.");
}

export type OpenReport = { id: string; kind: TargetKind; text: string; category: ReportCategory; details: string; createdAt: Date; targetHandle: string | null; reporterHandle: string | null };

/** Open reports: the most serious kinds first, then the oldest. */
export async function listReports(db: Db): Promise<OpenReport[]> {
  const { rows } = await db.query<OpenReport>(
    `SELECT p.id, p.target_kind AS kind, p.target_text AS text, p.category, p.details, p.created_at AS "createdAt", t.handle AS "targetHandle", w.handle AS "reporterHandle"
     FROM report p LEFT JOIN room t ON t.user_id = p.target_user_id LEFT JOIN room w ON w.user_id = p.reporter_id
     WHERE p.state = 'open'
     ORDER BY array_position(ARRAY['threat','personal_information','sexual'], p.category) NULLS LAST, p.created_at LIMIT 100`,
  );
  return rows;
}

/** The owner's decision on a report. Each one needs a reason and leaves a record. */
export async function decide(moderatorId: string, input: { reportId: string; action: string; reason: string }): Promise<Outcome> {
  const reason = input.reason.trim().slice(0, 500);
  if (!["dismiss", "remove", "suspend"].includes(input.action)) return no("Choose what to do.");
  if (!reason) return no("Write a short reason first.");
  if (!isId(input.reportId)) return no(GONE);
  return transaction(async (db) => {
    const { rows } = await db.query<{ kind: TargetKind; target: string; userId: string | null }>(
      `UPDATE report SET state = $2, decided_at = now() WHERE id = $1 AND state = 'open' RETURNING target_kind AS kind, target_id AS target, target_user_id AS "userId"`,
      [input.reportId, input.action === "dismiss" ? "dismissed" : "actioned"],
    );
    if (!rows[0]) return no("That report has already been decided.");
    const { kind, target, userId } = rows[0];
    if (input.action === "suspend" && userId === moderatorId) throw new Error("A moderator can't suspend themselves.");
    if (input.action === "remove") {
      if (kind === "room") await db.query("UPDATE room SET story = '', name = 'Room' WHERE user_id = $1", [target]);
      else await db.query(`UPDATE ${kind === "post" ? "post" : "note"} SET removed_at = now() WHERE id = $1`, [target]);
    }
    if (input.action === "suspend" && userId) {
      await db.query(`UPDATE "user" SET status = 'suspended' WHERE id = $1`, [userId]);
      await db.query('DELETE FROM session WHERE "userId" = $1', [userId]);
    }
    await db.query("INSERT INTO moderation_action (report_id, moderator_id, action, reason) VALUES ($1, $2, $3, $4)", [input.reportId, moderatorId, input.action, reason]);
    return yes(input.action === "dismiss" ? "Dismissed." : input.action === "remove" ? "Removed." : "Account suspended and signed out.");
  });
}
