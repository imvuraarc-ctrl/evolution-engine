import "server-only";
import { pool } from "./db";
import { allow } from "./limits";
import { visitorAddress } from "./viewer";

/**
 * What the three engine addresses share. They use the engine's own token in a header, never a browser's cookie,
 * so another website can't make somebody's browser act here.
 */
export const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function tooMany(): Promise<Response | null> {
  return (await allow(pool(), "enginePerAddress", await visitorAddress())) ? null : reply(429, { message: "Too many tries. Wait an hour." });
}

export function tokenOf(request: Request): string | null {
  return /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? null;
}
