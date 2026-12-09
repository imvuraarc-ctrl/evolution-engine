import type { FieldErrors } from "./domain/validation";

/**
 * The result every Server Action returns to its form. `nonce` changes on
 * every response so the UI reacts even when two results look identical.
 */
export type ActionState<F extends string = string> =
  | { status: "idle" }
  | { status: "success"; message: string; redirectTo?: string; nonce: number }
  | {
      status: "error";
      message: string;
      fieldErrors?: FieldErrors<F>;
      values?: Partial<Record<F, string>>;
      nonce: number;
    };

export const idleState: ActionState<never> = { status: "idle" };
