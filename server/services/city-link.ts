import "server-only";
import { io } from "next/cache";
import { cleanLinkCode, ENGINE_NAME_MAX } from "@/lib/domain/city-link";
import { getDb } from "../db/connection";
import { authorize } from "../security/permissions";
import type { WorkspaceContext } from "../workspace-context";
import { nowIso } from "./result";

/**
 * This engine's link to the owner's City account (docs/social/phase-5-plan.md, step 5). A link only proves that
 * the engine is theirs. What leaves this machine, and only when the owner asks: the one-time code, the name they
 * gave the engine, and afterwards the link's own token. Nothing here reads posts, thoughts, tasks or anything else.
 */

export type CityLink = { handle: string; engineName: string; address: string; linkedAt: string; lastCheckedAt: string };
export type LinkOutcome = { ok: true; message: string } | { ok: false; message: string };

const TRIAL_ADDRESS = "http://localhost:3200"; // the City running on this computer (npm run city:try)
const TIMEOUT_MS = 10_000;

/** Where the City is. Only https, or this computer: the code and token never cross a network in the clear. */
export function cityAddress(): string | null {
  try {
    const url = new URL(process.env.EVO_CITY_URL?.trim() || TRIAL_ADDRESS);
    const here = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return url.protocol === "https:" || (url.protocol === "http:" && here) ? url.origin : null;
  } catch {
    return null;
  }
}

type Row = { address: string; handle: string; engine_name: string; token: string; linked_at: string; last_checked_at: string };
const find = (ctx: WorkspaceContext) => getDb().prepare("SELECT * FROM city_link WHERE workspace_id = ?").get(ctx.workspaceId) as Row | undefined;
/** Removes this link and no newer one that took its place while we waited for an answer. */
const forget = (ctx: WorkspaceContext, token: string) => getDb().prepare("DELETE FROM city_link WHERE workspace_id = ? AND token = ?").run(ctx.workspaceId, token);

/** The link for display: everything but its token. */
export async function getCityLink(ctx: WorkspaceContext): Promise<CityLink | null> {
  await io();
  const row = find(ctx);
  return row ? { handle: row.handle, engineName: row.engine_name, address: row.address, linkedAt: row.linked_at, lastCheckedAt: row.last_checked_at } : null;
}

type Answer = { status: number; body: Record<string, unknown> };
async function ask(address: string, path: string, options: { token?: string; body?: Record<string, string> }): Promise<Answer | null> {
  try {
    const response = await fetch(`${address}/api/engine/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(options.token ? { authorization: `Bearer ${options.token}` } : {}) },
      body: JSON.stringify(options.body ?? {}),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json().catch(() => null);
    return { status: response.status, body: body && typeof body === "object" ? (body as Record<string, unknown>) : {} };
  } catch {
    return null; // not reachable, too slow, or a redirect
  }
}

const NO_ANSWER = "The City didn't answer. Check that it is running, then try again.";

export async function linkToCity(ctx: WorkspaceContext, input: { code: string; name: string }, confirmed: boolean): Promise<LinkOutcome> {
  const code = cleanLinkCode(input.code);
  if (!code) return { ok: false, message: "Type the 8 letters and numbers from your City account." };
  const name = input.name.replace(/\s+/g, " ").trim();
  if (!name || name.length > ENGINE_NAME_MAX) return { ok: false, message: `Give this engine a name of 1 to ${ENGINE_NAME_MAX} characters.` };
  const address = cityAddress();
  if (!address) return { ok: false, message: "The City's address isn't set up safely (EVO_CITY_URL must start with https://)." };
  if (find(ctx)) return { ok: false, message: "This engine is already linked. Unlink it first." };
  const decision = authorize(ctx, "city.link", { confirmed });
  if (!decision.allowed) return { ok: false, message: decision.reason };

  const answer = await ask(address, "link", { body: { code, name } });
  if (!answer) return { ok: false, message: NO_ANSWER };
  const { token, handle } = answer.body;
  if (answer.status === 403) return { ok: false, message: "That code didn't work. Codes work once, for 10 minutes. Get a new one and try again." };
  if (answer.status === 429) return { ok: false, message: "Too many tries. Wait an hour, then try again." };
  if (answer.status !== 200 || typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token) || typeof handle !== "string" || !/^[a-z0-9_]{3,20}$/.test(handle)) {
    return { ok: false, message: "The City's answer wasn't understood. Nothing was linked." };
  }
  const now = nowIso();
  const { changes } = getDb()
    .prepare("INSERT INTO city_link (workspace_id, address, handle, engine_name, token, linked_at, last_checked_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .run(ctx.workspaceId, address, handle, name, token, now, now);
  if (!changes) {
    // Another window linked it a moment earlier: hand this second token straight back.
    await ask(address, "unlink", { token });
    return { ok: false, message: "This engine is already linked." };
  }
  return { ok: true, message: `Linked to @${handle}.` };
}

/** Asks the City whether the link still stands. If it was cancelled there, it is forgotten here too. */
export async function checkCityLink(ctx: WorkspaceContext): Promise<LinkOutcome> {
  if (ctx.actor.type !== "user") return { ok: false, message: "Only you can do that." };
  const link = find(ctx);
  if (!link) return { ok: false, message: "This engine isn't linked." };
  const answer = await ask(link.address, "status", { token: link.token });
  if (!answer) return { ok: false, message: NO_ANSWER };
  if (answer.status === 401) {
    forget(ctx, link.token);
    return { ok: true, message: "It was unlinked from your City account, so it is unlinked here too." };
  }
  if (answer.status !== 200) return { ok: false, message: "The City couldn't check right now. Try again later." };
  getDb().prepare("UPDATE city_link SET last_checked_at = ? WHERE workspace_id = ? AND token = ?").run(nowIso(), ctx.workspaceId, link.token);
  return { ok: true, message: `Still linked to @${link.handle}.` };
}

/** Always works on this side. Says so plainly if the City could not be told. */
export async function unlinkFromCity(ctx: WorkspaceContext): Promise<LinkOutcome> {
  if (ctx.actor.type !== "user") return { ok: false, message: "Only you can do that." };
  const link = find(ctx);
  if (!link) return { ok: true, message: "This engine isn't linked." };
  forget(ctx, link.token);
  const answer = await ask(link.address, "unlink", { token: link.token });
  return { ok: true, message: answer?.status === 200 ? "Unlinked on both sides." : "Unlinked here, but the City didn't answer. Also choose Unlink in your City account." };
}
