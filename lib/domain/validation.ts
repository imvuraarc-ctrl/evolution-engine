/**
 * Small, dependency-free validation helpers shared by every domain module.
 * Validation always runs on the server (the source of truth); the forms
 * mirror the basic rules with HTML attributes for instant feedback.
 */

export type FieldErrors<F extends string> = Partial<Record<F, string>>;

export type ValidationResult<T, F extends string> =
  | { ok: true; data: T }
  | { ok: false; fieldErrors: FieldErrors<F> };

/** Anything with `get(name)` — `FormData` on the server, a Map in tests. */
export type FieldSource = { get(name: string): unknown };

/** Reads a trimmed string field; non-string values become "". */
export function readString(source: FieldSource, name: string): string {
  const value = source.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function isOneOf<T extends string>(options: readonly T[], value: string): value is T {
  return (options as readonly string[]).includes(value);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Accepts a real calendar date in `YYYY-MM-DD` form. */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Collects raw string values so a form can be re-filled after an error. */
export function echoValues<F extends string>(source: FieldSource, fields: readonly F[]) {
  const values: Partial<Record<F, string>> = {};
  for (const field of fields) values[field] = readString(source, field);
  return values;
}
