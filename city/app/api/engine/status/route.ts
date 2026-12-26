import { pool } from "@city/server/db";
import { whoseEngine } from "@city/server/engines";
import { reply, tokenOf, tooMany } from "@city/server/engine-api";

/** A linked engine asks whether it still is, and to whom. */
export async function POST(request: Request) {
  const limited = await tooMany();
  if (limited) return limited;
  const token = tokenOf(request);
  const owner = token ? await whoseEngine(pool(), token) : null;
  return owner ? reply(200, { handle: owner.handle }) : reply(401, { message: "This engine isn't linked." });
}
