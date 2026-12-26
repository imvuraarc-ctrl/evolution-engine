import { pool } from "@city/server/db";
import { exportAccount } from "@city/server/sharing";
import { viewer } from "@city/server/viewer";

export async function GET() {
  const me = await viewer();
  if (!me) return new Response("Sign in first.", { status: 401 });
  return new Response(JSON.stringify(await exportAccount(pool(), me.id), null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="evo-engine-account.json"', "cache-control": "no-store" },
  });
}
