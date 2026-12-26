import { auth, OPEN_AUTH_ROUTES } from "@city/server/auth";
import { pool } from "@city/server/db";
import { allow } from "@city/server/limits";
import { visitorAddress } from "@city/server/viewer";

/** Passkeys only. Every other route of the sign-in library answers "not found". */
async function handle(request: Request): Promise<Response> {
  if (!OPEN_AUTH_ROUTES.has(`${request.method} ${new URL(request.url).pathname}`)) return new Response(null, { status: 404 });
  if (!(await allow(pool(), "passkeyPerAddress", await visitorAddress()))) return Response.json({ message: "Too many tries. Wait an hour." }, { status: 429 });
  return auth().handler(request);
}

export { handle as GET, handle as POST };
