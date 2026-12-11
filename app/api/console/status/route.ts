import { connection } from "next/server";
import { getCompanionStatus } from "@/server/services/console";
import { getWorkspaceContext } from "@/server/workspace-context";

/** The Companion Module's real data (read-only). Polled by the console frame. */
export async function GET() {
  await connection();
  const status = await getCompanionStatus(await getWorkspaceContext());
  return Response.json(status, { headers: { "cache-control": "no-store" } });
}
