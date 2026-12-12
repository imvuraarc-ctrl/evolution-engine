import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { connection } from "next/server";
import { getMedia } from "@/server/services/posts";
import { getWorkspaceContext } from "@/server/workspace-context";

/**
 * Serves a post's file from this machine, by id only (never by path). The
 * stored type was sniffed from the file's contents at upload; the browser is
 * told not to guess another one. Ranges let audio and video seek.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/media/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const media = /^[0-9a-f-]{36}$/.test(id) ? getMedia(await getWorkspaceContext(), id) : null;
  if (!media) return new Response("Not found", { status: 404 });
  let size: number;
  try {
    size = (await stat(media.absolutePath)).size;
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const headers: Record<string, string> = {
    "content-type": media.mime,
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; sandbox",
    "cache-control": "private, max-age=3600",
    "accept-ranges": "bytes",
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    const stream = Readable.toWeb(createReadStream(media.absolutePath, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers: { ...headers, "content-length": String(end - start + 1), "content-range": `bytes ${start}-${end}/${size}` } });
  }
  const stream = Readable.toWeb(createReadStream(media.absolutePath)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "content-length": String(size) } });
}
