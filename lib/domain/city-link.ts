/** The one-time code that links an engine to an account. Used by the City, which makes it, and the engine, which hands it in. */

/** No 0/O, 1/I/L or U, so it can be read aloud and typed without mistakes. */
export const LINK_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
export const LINK_CODE_LENGTH = 8;

/** The code as made, or null. Small letters, spaces and dashes are fine when typing. */
export function cleanLinkCode(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const code = value.toUpperCase().replace(/[\s-]/g, "");
  return code.length === LINK_CODE_LENGTH && [...code].every((c) => LINK_CODE_ALPHABET.includes(c)) ? code : null;
}

/** "K7Q4-M2XD": easier to read in two halves. */
export const showLinkCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

export const ENGINE_NAME_MAX = 40;
