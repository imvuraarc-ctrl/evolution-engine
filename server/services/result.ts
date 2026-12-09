import type { FieldErrors } from "@/lib/domain/validation";

/** Outcome of a write operation, independent of HTTP or UI concerns. */
export type ServiceResult<T, F extends string = string> =
  | { ok: true; value: T }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "invalid"; fieldErrors: FieldErrors<F> };

export function nowIso(): string {
  return new Date().toISOString();
}
