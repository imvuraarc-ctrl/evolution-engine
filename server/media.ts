import "server-only";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Where post media lives: a `media` folder beside the database file
 * (`.data/media/` for the owner's app; each test run gets its own). Files are
 * named by id with an extension decided by their checked type, never by the
 * uploaded name, and served only through /api/media/[id], which looks the
 * file up in the database. Nothing here is executable or browsable.
 */
export function mediaRoot(): string {
  const configured = process.env.EVOLUTION_ENGINE_DB_PATH?.trim();
  const dbFile = configured ? path.resolve(configured) : path.join(process.cwd(), ".data", "evolution-engine.sqlite");
  return path.join(path.dirname(dbFile), "media");
}

const SAFE_ID = /^[0-9a-f-]{36}$/;

/** The relative path stored in post_media for a new file. */
export function mediaRelativePath(postId: string, mediaId: string, ext: string): string {
  if (!SAFE_ID.test(postId) || !SAFE_ID.test(mediaId) || !/^[a-z0-9]{2,4}$/.test(ext)) throw new Error("Unsafe media path");
  return `${postId}/${mediaId}.${ext}`;
}

/** Resolves a stored relative path inside the media root, refusing anything that would step outside it. */
export function mediaAbsolutePath(relative: string): string {
  const root = mediaRoot();
  const full = path.resolve(root, relative);
  if (!full.startsWith(root + path.sep)) throw new Error("Media path outside the media folder");
  return full;
}

export function writeMediaFile(relative: string, data: Uint8Array): void {
  const full = mediaAbsolutePath(relative);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, data, { flag: "wx" });
}

/** Removes a post's media folder (after its rows are deleted). */
export function removePostMedia(postId: string): void {
  if (!SAFE_ID.test(postId)) return;
  rmSync(path.join(mediaRoot(), postId), { recursive: true, force: true });
}
