import "server-only";
import type { DatabaseSync, SQLRow } from "node:sqlite";
import type { MediaKind, PostKind } from "@/lib/domain/feed";

/** SQL for the owner's posts and their media (migration v6). Every query is scoped by workspace. */

export type PostMedia = {
  id: string;
  postId: string;
  kind: MediaKind;
  path: string;
  mime: string;
  bytes: number;
  altText: string | null;
  position: number;
};

export type Post = {
  id: string;
  kind: PostKind;
  body: string;
  projectId: string | null;
  projectName: string | null;
  analysable: boolean;
  careFlag: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  media: PostMedia[];
};

function toMedia(row: SQLRow): PostMedia {
  return {
    id: String(row.id),
    postId: String(row.post_id),
    kind: String(row.kind) as MediaKind,
    path: String(row.path),
    mime: String(row.mime),
    bytes: Number(row.bytes),
    altText: row.alt_text == null ? null : String(row.alt_text),
    position: Number(row.position),
  };
}

function toPost(row: SQLRow, media: PostMedia[]): Post {
  return {
    id: String(row.id),
    kind: String(row.kind) as PostKind,
    body: String(row.body ?? ""),
    projectId: row.project_id == null ? null : String(row.project_id),
    projectName: row.project_name == null ? null : String(row.project_name),
    analysable: Number(row.analysable) === 1,
    careFlag: Number(row.care_flag) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    deletedAt: row.deleted_at == null ? null : String(row.deleted_at),
    media,
  };
}

const SELECT = `SELECT p.*, pr.name AS project_name FROM posts p LEFT JOIN projects pr ON pr.id = p.project_id`;

function withMedia(db: DatabaseSync, rows: SQLRow[]): Post[] {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => String(r.id));
  const media = db
    .prepare(`SELECT * FROM post_media WHERE post_id IN (${ids.map(() => "?").join(",")}) ORDER BY position`)
    .all(...ids)
    .map(toMedia);
  return rows.map((row) => toPost(row, media.filter((m) => m.postId === String(row.id))));
}

/** Posts created since a time, newest first (deleted ones left out). */
export function listPostsSince(db: DatabaseSync, workspaceId: string, sinceIso: string, limit = 50): Post[] {
  return withMedia(
    db,
    db.prepare(`${SELECT} WHERE p.workspace_id = ? AND p.deleted_at IS NULL AND p.created_at >= ? ORDER BY p.created_at DESC, p.rowid DESC LIMIT ?`).all(workspaceId, sinceIso, limit),
  );
}

/** Posts created before a time ("Show earlier"), newest first. */
export function listPostsBefore(db: DatabaseSync, workspaceId: string, beforeIso: string, limit: number): Post[] {
  return withMedia(
    db,
    db.prepare(`${SELECT} WHERE p.workspace_id = ? AND p.deleted_at IS NULL AND p.created_at < ? ORDER BY p.created_at DESC, p.rowid DESC LIMIT ?`).all(workspaceId, beforeIso, limit),
  );
}

export function countPostsBefore(db: DatabaseSync, workspaceId: string, beforeIso: string): number {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM posts WHERE workspace_id = ? AND deleted_at IS NULL AND created_at < ?`).get(workspaceId, beforeIso);
  return Number(row?.n ?? 0);
}

export function findPost(db: DatabaseSync, workspaceId: string, id: string): Post | null {
  const row = db.prepare(`${SELECT} WHERE p.workspace_id = ? AND p.id = ?`).get(workspaceId, id);
  return row ? withMedia(db, [row])[0] : null;
}

export function findMedia(db: DatabaseSync, workspaceId: string, mediaId: string): PostMedia | null {
  const row = db
    .prepare(`SELECT m.* FROM post_media m JOIN posts p ON p.id = m.post_id WHERE p.workspace_id = ? AND m.id = ? AND p.deleted_at IS NULL`)
    .get(workspaceId, mediaId);
  return row ? toMedia(row) : null;
}

export type NewPost = { id: string; kind: PostKind; body: string; projectId: string | null; analysable: boolean; careFlag: boolean };

export function insertPost(db: DatabaseSync, workspaceId: string, post: NewPost, now: string): void {
  db.prepare(
    `INSERT INTO posts (id, workspace_id, kind, body, project_id, visibility, analysable, care_flag, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'private', ?, ?, ?, ?)`,
  ).run(post.id, workspaceId, post.kind, post.body, post.projectId, post.analysable ? 1 : 0, post.careFlag ? 1 : 0, now, now);
}

export function insertMedia(db: DatabaseSync, media: Omit<PostMedia, "altText"> & { altText: string | null }): void {
  db.prepare(
    `INSERT INTO post_media (id, post_id, kind, path, mime, bytes, alt_text, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(media.id, media.postId, media.kind, media.path, media.mime, media.bytes, media.altText, media.position);
}

export function setAnalysable(db: DatabaseSync, workspaceId: string, id: string, analysable: boolean, now: string): boolean {
  const result = db
    .prepare(`UPDATE posts SET analysable = ?, updated_at = ? WHERE workspace_id = ? AND id = ? AND deleted_at IS NULL`)
    .run(analysable ? 1 : 0, now, workspaceId, id);
  return Number(result.changes) > 0;
}

/**
 * Deletes a post for good: its row and media rows go, its "Why" links go, and
 * a suggestion left with no remaining source is expired. Returns the media
 * paths so the caller can remove the files.
 */
export function deletePost(db: DatabaseSync, workspaceId: string, id: string): { deleted: boolean; mediaPaths: string[] } {
  const post = findPost(db, workspaceId, id);
  if (!post) return { deleted: false, mediaPaths: [] };
  const affected = db
    .prepare(`SELECT DISTINCT suggestion_id FROM suggestion_sources WHERE source_kind = 'post' AND source_id = ?`)
    .all(id)
    .map((r) => String(r.suggestion_id));
  db.prepare(`DELETE FROM suggestion_sources WHERE source_kind = 'post' AND source_id = ?`).run(id);
  for (const suggestionId of affected) {
    const left = db.prepare(`SELECT COUNT(*) AS n FROM suggestion_sources WHERE suggestion_id = ?`).get(suggestionId);
    if (Number(left?.n ?? 0) === 0) db.prepare(`UPDATE suggestions SET status = 'expired' WHERE id = ?`).run(suggestionId);
  }
  db.prepare(`DELETE FROM posts WHERE workspace_id = ? AND id = ?`).run(workspaceId, id);
  return { deleted: true, mediaPaths: post.media.map((m) => m.path) };
}
