import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { describeBudget, splitBudgetNotes } from "@/lib/domain/budget-display";
import type { BudgetRecord } from "@/lib/domain/token-budget";

const EMPTY: BudgetRecord = {
  estimatedInputTokens: null,
  contextWindow: null,
  replyTokenLimit: null,
  promptChars: null,
  budgetNotes: null,
  responseTruncated: null,
};
const record = (values: Partial<BudgetRecord>): BudgetRecord => ({ ...EMPTY, ...values });

describe("describeBudget", () => {
  test("normal row: usage, model count and reply room, nothing flagged", () => {
    const view = describeBudget({
      budget: record({ estimatedInputTokens: 1382, contextWindow: 8192, replyTokenLimit: 4096, promptChars: 4736, responseTruncated: false }),
      inputTokens: 899,
    });
    assert.deepEqual(view, {
      contextUsed: "~1,382 of 8,192 tokens, estimated",
      modelCounted: "model counted 899",
      replyRoom: "up to 4,096 tokens",
      refused: false,
      shortened: false,
      notes: [],
      hitLengthLimit: false,
      markers: [],
    });
  });

  test("no model count recorded: the estimate stands alone", () => {
    const view = describeBudget({ budget: record({ estimatedInputTokens: 362, contextWindow: 8192, replyTokenLimit: 2048 }) });
    assert.equal(view?.modelCounted, null);
    assert.equal(view?.contextUsed, "~362 of 8,192 tokens, estimated");
  });

  test("shortened row: marker shown and each note listed separately", () => {
    const view = describeBudget({
      budget: record({
        estimatedInputTokens: 2909,
        contextWindow: 4096,
        replyTokenLimit: 1536,
        budgetNotes:
          "Left out 2 older conversation messages. Shortened Result of “Plan the First Issue”: kept 1,200 of 3,400 characters.",
        responseTruncated: false,
      }),
      inputTokens: 1940,
    });
    assert.equal(view?.shortened, true);
    assert.equal(view?.refused, false);
    assert.deepEqual(view?.markers, ["Shortened to fit"]);
    assert.deepEqual(view?.notes, [
      "Left out 2 older conversation messages.",
      "Shortened Result of “Plan the First Issue”: kept 1,200 of 3,400 characters.",
    ]);
  });

  test("length-limit row: warning marker even though nothing was shortened", () => {
    const view = describeBudget({
      budget: record({ estimatedInputTokens: 508, contextWindow: 8192, replyTokenLimit: 1024, responseTruncated: true }),
      inputTokens: 368,
    });
    assert.equal(view?.hitLengthLimit, true);
    assert.equal(view?.shortened, false);
    assert.deepEqual(view?.markers, ["Reply hit the length limit"]);
  });

  test("shortened and cut off: both markers, shortened first", () => {
    const view = describeBudget({
      budget: record({ estimatedInputTokens: 900, contextWindow: 2048, replyTokenLimit: 512, budgetNotes: "Left out 1 older conversation message.", responseTruncated: true }),
    });
    assert.deepEqual(view?.markers, ["Shortened to fit", "Reply hit the length limit"]);
  });

  test("overflow row: refused, no shortened marker, no reply room or model count", () => {
    const view = describeBudget({
      budget: record({ estimatedInputTokens: 2321, contextWindow: 2048, budgetNotes: "Refused before sending: the required parts do not fit." }),
      inputTokens: null,
      errorCode: "context_overflow",
    });
    assert.deepEqual(view, {
      contextUsed: "~2,321 of 2,048 tokens, estimated",
      modelCounted: null,
      replyRoom: null,
      refused: true,
      shortened: false,
      notes: ["Refused before sending: the required parts do not fit."],
      hitLengthLimit: false,
      markers: [],
    });
  });

  test("old row with empty budget fields shows nothing", () => {
    assert.equal(describeBudget({ budget: EMPTY, inputTokens: 300, errorCode: null }), null);
    assert.equal(describeBudget({ budget: undefined }), null);
    assert.equal(describeBudget({ budget: null, errorCode: "context_overflow" }), null);
  });

  test("other errors with budget fields are not treated as refusals", () => {
    const view = describeBudget({
      budget: record({ estimatedInputTokens: 700, contextWindow: 8192, replyTokenLimit: 4096 }),
      errorCode: "empty_output",
    });
    assert.equal(view?.refused, false);
    assert.equal(view?.replyRoom, "up to 4,096 tokens");
  });

  test("never echoes prompt sizes beyond counts: promptChars is not displayed", () => {
    const view = describeBudget({ budget: record({ estimatedInputTokens: 10, contextWindow: 100, promptChars: 12345 }) });
    assert.ok(!JSON.stringify(view).includes("12,345"));
  });
});

describe("splitBudgetNotes", () => {
  test("empty values give no notes", () => {
    assert.deepEqual(splitBudgetNotes(null), []);
    assert.deepEqual(splitBudgetNotes("   "), []);
  });

  test("keeps a note's own inner sentences together", () => {
    assert.deepEqual(splitBudgetNotes("Shortened Notes v. 2: kept 10 of 20 characters. Left out 3 older conversation messages."), [
      "Shortened Notes v. 2: kept 10 of 20 characters.",
      "Left out 3 older conversation messages.",
    ]);
  });
});
