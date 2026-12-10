import type { BudgetRecord } from "./token-budget";

/**
 * Plain-language view of the context-budget diagnostics stored with an AI reply
 * or agent run. Pure: the UI only renders what this returns. Never includes
 * prompt contents, only counts and the planner's own notes.
 */
export type BudgetDisplay = {
  /** "~1,240 of 8,192 tokens, estimated" (or "~1,240 tokens, estimated" without a window). */
  contextUsed: string | null;
  /** "model counted 899" when the provider reported the prompt's real size. */
  modelCounted: string | null;
  /** "up to 4,096 tokens" for the reply allowance. */
  replyRoom: string | null;
  /** The request was refused before sending (context_overflow). */
  refused: boolean;
  /** Something was left out or cut to fit. */
  shortened: boolean;
  /** The planner's notes, one per item (shortening notes, or the refusal note). */
  notes: string[];
  /** The reply stopped at the length limit. */
  hitLengthLimit: boolean;
  /** Short labels to show even when the details are collapsed. */
  markers: string[];
};

export type BudgetDisplayInput = {
  budget: BudgetRecord | null | undefined;
  /** The provider's prompt-token count, when recorded. */
  inputTokens?: number | null;
  errorCode?: string | null;
};

const count = (n: number) => Math.round(n).toLocaleString("en");

/** Stored notes are joined with spaces; split them back at each note's start. */
export function splitBudgetNotes(notes: string | null | undefined): string[] {
  if (!notes || !notes.trim()) return [];
  return notes
    .trim()
    .split(/(?<=\.)\s+(?=(?:Left out|Shortened|Refused) )/)
    .map((note) => note.trim())
    .filter(Boolean);
}

/** Returns null when nothing was recorded (older rows), so nothing extra is shown. */
export function describeBudget({ budget, inputTokens = null, errorCode = null }: BudgetDisplayInput): BudgetDisplay | null {
  if (!budget) return null;
  const { estimatedInputTokens: estimate, contextWindow: window, replyTokenLimit: reply } = budget;
  const notes = splitBudgetNotes(budget.budgetNotes);
  const hitLengthLimit = budget.responseTruncated === true;
  if (estimate == null && window == null && reply == null && notes.length === 0 && !hitLengthLimit) return null;

  const refused = errorCode === "context_overflow";
  const shortened = !refused && notes.length > 0;

  const contextUsed =
    estimate != null
      ? window != null
        ? `~${count(estimate)} of ${count(window)} tokens, estimated`
        : `~${count(estimate)} tokens, estimated`
      : window != null
        ? `${count(window)}-token window`
        : null;

  const markers: string[] = [];
  if (shortened) markers.push("Shortened to fit");
  if (hitLengthLimit) markers.push("Reply hit the length limit");

  return {
    contextUsed,
    modelCounted: !refused && inputTokens != null ? `model counted ${count(inputTokens)}` : null,
    replyRoom: refused ? null : reply != null ? `up to ${count(reply)} tokens` : null,
    refused,
    shortened,
    notes,
    hitLengthLimit,
    markers,
  };
}
