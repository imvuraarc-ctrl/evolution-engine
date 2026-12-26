import { pool } from "@city/server/db";
import { unlinkByToken } from "@city/server/engines";
import { reply, tokenOf, tooMany } from "@city/server/engine-api";

/** A linked engine unlinks itself. The answer is the same if it already was. */
export async function POST(request: Request) {
  const limited = await tooMany();
  if (limited) return limited;
  const token = tokenOf(request);
  if (token) await unlinkByToken(pool(), token);
  return reply(200, { unlinked: true });
}
