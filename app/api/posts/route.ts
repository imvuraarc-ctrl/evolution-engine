import { connection } from "next/server";
import { MEDIA_TYPES } from "@/lib/domain/feed";
import { createPost, type UploadedFile } from "@/server/services/posts";
import { getWorkspaceContext } from "@/server/workspace-context";

/**
 * Creates a post with its files (Server Actions stop at 1 MB, so uploads come
 * here). Same-origin only. The service checks every file by its real contents
 * and size; this handler refuses oversized bodies before reading them.
 */

const LARGEST_FILE = Math.max(...Object.values(MEDIA_TYPES).map((t) => t.maxBytes));
const BODY_LIMIT = LARGEST_FILE + 1024 * 1024;
const ALBUM_LIMIT = 12 * MEDIA_TYPES["image/jpeg"].maxBytes + 1024 * 1024;

const fail = (error: string, status = 400) => Response.json({ ok: false, error }, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  await connection();
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return fail("Posts can only be made from this app.", 403);
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > Math.max(BODY_LIMIT, ALBUM_LIMIT)) return fail("That is too large to post.", 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("That didn't arrive in one piece. Please try again.");
  }
  const files: UploadedFile[] = [];
  for (const entry of form.getAll("files")) {
    if (typeof entry === "string") return fail("A file was missing.");
    files.push({ name: entry.name, size: entry.size, bytes: new Uint8Array(await entry.arrayBuffer()) });
  }
  const projectId = String(form.get("projectId") ?? "");
  try {
    const result = createPost(await getWorkspaceContext(), {
      kind: String(form.get("kind") ?? ""),
      body: String(form.get("body") ?? ""),
      projectId: projectId === "" ? null : projectId,
      analysable: form.get("analysable") !== "0",
      files,
    });
    return result.ok
      ? Response.json({ ok: true, postId: result.postId, careFlag: result.careFlag }, { headers: { "cache-control": "no-store" } })
      : fail(result.error);
  } catch (error) {
    console.error("Create post failed", error instanceof Error ? error.name : "unknown");
    return fail("Something went wrong. Please try again.", 500);
  }
}
