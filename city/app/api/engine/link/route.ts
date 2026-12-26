import { linkEngine } from "@city/server/engines";
import { reply, tooMany } from "@city/server/engine-api";

/** An engine hands in the one-time code and its name. */
export async function POST(request: Request) {
  const limited = await tooMany();
  if (limited) return limited;
  if (Number(request.headers.get("content-length") ?? "0") > 1_000 || !request.headers.get("content-type")?.startsWith("application/json")) return reply(400, { message: "That request wasn't understood." });
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return reply(400, { message: "That request wasn't understood." });
  const { code, name } = body as { code?: unknown; name?: unknown };
  const result = await linkEngine({ code, name });
  return result.ok ? reply(200, { token: result.token, handle: result.handle }) : reply(403, { message: result.message });
}
