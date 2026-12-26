import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { config } from "./config";

/** A random token nobody can guess (256 bits), safe in a link. */
export const newToken = () => randomBytes(32).toString("base64url");

/**
 * A keyed fingerprint. The database keeps these instead of codes, tokens, email addresses or network
 * addresses, so a copy of the database alone cannot be turned back into them.
 */
export function fingerprint(purpose: string, value: string): string {
  return createHmac("sha256", config().secret).update(`${purpose}\0${value}`).digest("base64url");
}
