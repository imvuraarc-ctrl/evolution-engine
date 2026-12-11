import { connection } from "next/server";
import { runStartupChecks } from "@/server/services/console";

/** The start-up checks the app can really perform (read-only, never a paid call). */
export async function GET() {
  await connection();
  const checks = await runStartupChecks();
  return Response.json({ checks }, { headers: { "cache-control": "no-store" } });
}
