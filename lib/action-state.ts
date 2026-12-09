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

/**
 * A key for a form that re-mounts its fields after each Server Action result.
 * React resets a form after its action runs, and a <select> resets to the
 * option it mounted with; re-mounting makes every field start again from the
 * values the action returned, so a rejected submission keeps the person's choices.
 */
export function formKey(state: ActionState<string>): number {
  return state.status === "idle" ? 0 : state.nonce;
}
