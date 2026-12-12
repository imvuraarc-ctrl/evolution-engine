import "server-only";
import { io } from "next/cache";
import { suggestsDistress } from "@/lib/domain/care";
import { checkMediaFile, MEDIA_FOR_KIND, POST_KINDS, validatePost, type PostKind } from "@/lib/domain/feed";
import { getDb, transaction } from "../db/connection";
import { mediaAbsolutePath, mediaRelativePath, removePostMedia, writeMediaFile } from "../media";
import * as posts from "../repositories/posts";
import { findProject } from "../repositories/projects";
import type { WorkspaceContext } from "../workspace-context";
import { nowIso } from "./result";

/**
 * The owner's posts. Every post is private: it stays on this machine and is
 * never published (visibility "private" is the only value in this phase).
 * The distress screen runs here, on save, before any model can see the post.
 */

export type UploadedFile = { name: string; size: number; bytes: Uint8Array };

export type CreatePostInput = { kind: string; body: string; projectId: string | null; analysable: boolean; files: UploadedFile[] };

export type CreatePostResult = { ok: true; postId: string; careFlag: boolean } | { ok: false; error: string };

export function createPost(ctx: WorkspaceContext, input: CreatePostInput): CreatePostResult {
  if (ctx.actor.type !== "user") return { ok: false, error: "Only you can post." };
  const kind = input.kind as PostKind;
  if (!POST_KINDS.includes(kind)) return { ok: false, error: "Choose what kind of post this is." };
  const body = input.body.trim();
  const files = MEDIA_FOR_KIND[kind] ? input.files.filter((f) => f.size > 0) : [];
  const problem = validatePost({ kind, body, projectId: input.projectId, analysable: input.analysable, fileCount: files.length });
  if (problem) return { ok: false, error: problem };

  const checked: { file: UploadedFile; check: Extract<ReturnType<typeof checkMediaFile>, { ok: true }> }[] = [];
  for (const file of files) {
    const check = checkMediaFile(kind, file.name, file.size, file.bytes.subarray(0, 16));
    if (!check.ok) return { ok: false, error: check.reason };
    checked.push({ file, check });
  }

  const db = getDb();
  if (input.projectId && !findProject(db, ctx.workspaceId, input.projectId)) return { ok: false, error: "That project no longer exists." };

  const postId = crypto.randomUUID();
  const careFlag = suggestsDistress(body);
  try {
    transaction((tx) => {
      const now = nowIso();
      posts.insertPost(tx, ctx.workspaceId, { id: postId, kind, body, projectId: input.projectId, analysable: input.analysable, careFlag }, now);
      checked.forEach(({ file, check }, position) => {
        const id = crypto.randomUUID();
        const relative = mediaRelativePath(postId, id, check.ext);
        writeMediaFile(relative, file.bytes);
        posts.insertMedia(tx, { id, postId, kind: check.kind, path: relative, mime: check.mime, bytes: file.size, altText: null, position });
      });
    });
  } catch (error) {
    removePostMedia(postId);
    throw error;
  }
  return { ok: true, postId, careFlag };
}

export async function listRecentPosts(ctx: WorkspaceContext, sinceIso: string) {
  await io();
  return posts.listPostsSince(getDb(), ctx.workspaceId, sinceIso);
}

export async function listEarlierPosts(ctx: WorkspaceContext, beforeIso: string, limit: number) {
  await io();
  return posts.listPostsBefore(getDb(), ctx.workspaceId, beforeIso, limit);
}

export function setPostAnalysable(ctx: WorkspaceContext, postId: string, analysable: boolean): boolean {
  if (ctx.actor.type !== "user") return false;
  return posts.setAnalysable(getDb(), ctx.workspaceId, postId, analysable, nowIso());
}

/** Deleting is the owner's own act (protected for the engine); it removes the post's files too. */
export function deletePost(ctx: WorkspaceContext, postId: string): boolean {
  if (ctx.actor.type !== "user") return false;
  const result = transaction((tx) => posts.deletePost(tx, ctx.workspaceId, postId));
  if (result.deleted) removePostMedia(postId);
  return result.deleted;
}

/** A post's file, with its absolute path checked to sit inside the media folder. */
export function getMedia(ctx: WorkspaceContext, mediaId: string): (posts.PostMedia & { absolutePath: string }) | null {
  const media = posts.findMedia(getDb(), ctx.workspaceId, mediaId);
  if (!media) return null;
  try {
    return { ...media, absolutePath: mediaAbsolutePath(media.path) };
  } catch {
    return null;
  }
}
