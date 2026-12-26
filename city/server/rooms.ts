import "server-only";
import { handleProblem } from "@/lib/domain/joining";
import type { Db } from "./db";
import { fingerprint } from "./secrets";

/**
 * Rooms, posts and notes. Every function is told who is asking and checks it in the same query that reads or
 * writes, so knowing an id is never enough.
 */

export type Member = { id: string; email: string; handle: string; roomName: string; owner: boolean };
export type Outcome = { ok: true; message: string } | { ok: false; message: string };
export type Room = { userId: string; handle: string; name: string; story: string; mine: boolean };
export type Post = { id: string; body: string; createdAt: Date };
export type Note = { id: string; body: string; createdAt: Date; handle: string; mine: boolean };

const no = (message: string): Outcome => ({ ok: false, message });
const yes = (message: string): Outcome => ({ ok: true, message });
export const GONE = "That isn't here any more.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isId = (value: string) => UUID.test(value);

/** Text as people type it: one kind of line ending, no invisible control characters, no more than two empty lines. */
export function cleanText(value: string): string {
  return value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/\n{4,}/g, "\n\n\n").trim();
}
const oneLine = (value: string) => cleanText(value).replace(/\s+/g, " ");

/** $viewer and the person in `column` can see each other: neither has blocked the other and the account is active. */
const visible = (viewer: string, column: string) =>
  `NOT EXISTS (SELECT 1 FROM block b WHERE (b.blocker_id = ${viewer} AND b.blocked_id = ${column}) OR (b.blocker_id = ${column} AND b.blocked_id = ${viewer}))
   AND EXISTS (SELECT 1 FROM "user" u WHERE u.id = ${column} AND u.status = 'active')`;

export async function handleTaken(db: Db, handle: string): Promise<boolean> {
  const { rowCount } = await db.query("SELECT 1 FROM room WHERE handle = $1 UNION ALL SELECT 1 FROM resting_handle WHERE handle_hash = $2 AND until > now()", [handle, fingerprint("handle", handle)]);
  return (rowCount ?? 0) > 0;
}

export async function openRoom(db: Db, userId: string, input: { handle: string; name: string }): Promise<Outcome> {
  const handle = input.handle.trim().toLowerCase();
  const name = oneLine(input.name);
  const problem = handleProblem(handle);
  if (problem) return no(problem);
  if (!name || name.length > 40) return no("Give your Room a name of 1 to 40 characters.");
  if (await handleTaken(db, handle)) return no("That name is taken. Try another.");
  // Two people choosing the same handle at once: the database lets one through.
  const { rowCount } = await db.query("INSERT INTO room (user_id, handle, name) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [userId, handle, name]);
  return rowCount ? yes("Your Room is open.") : no("That name is taken. Try another.");
}

export async function findRoom(db: Db, viewerId: string, handle: string): Promise<Room | null> {
  const { rows } = await db.query<Room>(
    `SELECT r.user_id AS "userId", r.handle, r.name, r.story, r.user_id = $1 AS mine FROM room r WHERE r.handle = $2 AND ${visible("$1", "r.user_id")}`,
    [viewerId, handle],
  );
  return rows[0] ?? null;
}

export async function listRooms(db: Db, viewerId: string): Promise<{ handle: string; name: string; story: string }[]> {
  // By name, never by popularity.
  const { rows } = await db.query(`SELECT r.handle, r.name, r.story FROM room r WHERE r.user_id <> $1 AND ${visible("$1", "r.user_id")} ORDER BY lower(r.name), r.handle LIMIT 200`, [viewerId]);
  return rows;
}

export const ROOM_POSTS = 100;

/** Newest first. A Room shows the last 100; `limit: null` gives every one, for "What you share". */
export async function listPosts(db: Db, room: Room, limit: number | null = ROOM_POSTS): Promise<Post[]> {
  const { rows } = await db.query<Post>('SELECT id, body, created_at AS "createdAt" FROM post WHERE user_id = $1 AND removed_at IS NULL ORDER BY created_at DESC, id LIMIT $2', [room.userId, limit]);
  return rows;
}

export async function listNotes(db: Db, viewerId: string, room: Room): Promise<Note[]> {
  const { rows } = await db.query<Note>(
    `SELECT n.id, n.body, n.created_at AS "createdAt", a.handle, n.author_id = $1 AS mine FROM note n JOIN room a ON a.user_id = n.author_id
     WHERE n.room_id = $2 AND n.hidden_at IS NULL AND n.removed_at IS NULL AND ${visible("$1", "n.author_id")} AND ${visible("$2", "n.author_id")}
     ORDER BY n.created_at DESC, n.id LIMIT 100`,
    [viewerId, room.userId],
  );
  return rows;
}

export async function updateRoom(db: Db, userId: string, input: { name: string; story: string }): Promise<Outcome> {
  const name = oneLine(input.name);
  const story = cleanText(input.story);
  if (!name || name.length > 40) return no("Give your Room a name of 1 to 40 characters.");
  if (story.length > 1_000) return no("Keep your story to 1,000 characters.");
  await db.query("UPDATE room SET name = $2, story = $3 WHERE user_id = $1", [userId, name, story]);
  return yes("Saved.");
}

export async function publishPost(db: Db, userId: string, value: string): Promise<Outcome> {
  const body = cleanText(value);
  if (!body) return no("Write something first.");
  if (body.length > 5_000) return no("Keep a post to 5,000 characters.");
  await db.query("INSERT INTO post (user_id, body) VALUES ($1, $2)", [userId, body]);
  return yes("Published to your Room.");
}

export async function deletePost(db: Db, userId: string, id: string): Promise<Outcome> {
  if (!isId(id)) return no(GONE);
  const { rowCount } = await db.query("DELETE FROM post WHERE id = $1 AND user_id = $2", [id, userId]);
  return rowCount ? yes("No longer shared.") : no(GONE);
}

export async function leaveNote(db: Db, authorId: string, handle: string, value: string): Promise<Outcome> {
  const body = cleanText(value);
  if (!body) return no("Write something first.");
  if (body.length > 500) return no("Keep a note to 500 characters.");
  const { rowCount } = await db.query(
    `INSERT INTO note (room_id, author_id, body) SELECT r.user_id, $1, $3 FROM room r WHERE r.handle = $2 AND r.user_id <> $1 AND ${visible("$1", "r.user_id")}`,
    [authorId, handle, body],
  );
  return rowCount ? yes("Your note is on the door.") : no(GONE);
}

/** The Room's owner hides any note on their door. */
export async function hideNote(db: Db, roomOwnerId: string, id: string): Promise<Outcome> {
  if (!isId(id)) return no(GONE);
  const { rowCount } = await db.query("UPDATE note SET hidden_at = now() WHERE id = $1 AND room_id = $2 AND hidden_at IS NULL", [id, roomOwnerId]);
  return rowCount ? yes("Hidden from your Room.") : no(GONE);
}

/** Whoever wrote a note can take it back. */
export async function deleteNote(db: Db, authorId: string, id: string): Promise<Outcome> {
  if (!isId(id)) return no(GONE);
  const { rowCount } = await db.query("DELETE FROM note WHERE id = $1 AND author_id = $2", [id, authorId]);
  return rowCount ? yes("No longer shared.") : no(GONE);
}
