/**
 * Provider-independent token estimation and prompt budgeting.
 *
 * There is no tokenizer here (they are model-specific and would add
 * dependencies). Estimates deliberately run high, so a prompt that fits the
 * budget also fits the model's real context window.
 *
 * A prompt is described as parts:
 * - required parts (instructions, safety boundaries, the task, output rules)
 *   are never shortened;
 * - shrinkable parts (dependency results, report inputs, the workspace
 *   snapshot) are shortened only with a visible marker;
 * - earlier conversation history is dropped oldest-first, with a note.
 * If the required parts plus a minimum reply cannot fit, the request is
 * refused before anything is sent.
 */

/**
 * Live calibration (December 2026, Ollama qwen2.5:3b): ordinary English
 * prompts measured 4.4–4.8 characters per token. Code, JSON, numbers and
 * non-English text pack more tokens into each character, so the estimate
 * assumes 4 and adds a 15% margin on top.
 */
export const CALIBRATED_CHARS_PER_TOKEN = 4;
export const ESTIMATE_SAFETY_MARGIN = 0.15;

export const TOKEN_BUDGET = {
  charsPerToken: CALIBRATED_CHARS_PER_TOKEN,
  /** Added on top of every estimate. */
  safetyMargin: ESTIMATE_SAFETY_MARGIN,
  /** Role and formatting overhead per message (the system prompt counts as one). */
  perMessageTokens: 8,
  /** A request is refused rather than allowed a smaller reply than this. */
  minReplyTokens: 512,
  /** Reply floor when a request names none (see REPLY_FLOORS). */
  defaultReplyFloor: 1_024,
  /** No shrinkable part is cut below this many characters. */
  minShrinkChars: 200,
} as const;

/**
 * Per-path reply floors. When a prompt does not fit with the full policy
 * reply, the reply allowance shrinks to this floor before any content is cut.
 * Below the floor (down to minReplyTokens) only when the protected parts
 * alone need the room. Live replies for reference: chat 15–60 tokens, tasks
 * 90–770, proposals about 290, reports 410–540.
 */
export const REPLY_FLOORS = {
  /** Lab answers are short prose. */
  chat: 1_024,
  /** A Lab plan is JSON with several objectives and their tasks. */
  plan: 1_536,
  /** One written deliverable. */
  task: 1_024,
  /** A JSON task list of at most 8 tasks. */
  coordinationPlan: 1_024,
  /** Consolidates several results, so it needs the most room. */
  coordinationReport: 1_536,
} as const;

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / TOKEN_BUDGET.charsPerToken);
}

/** Estimated input tokens for a system prompt plus messages, including overhead and the safety margin. */
export function estimatePromptTokens(system: string, messages: readonly { content: string }[]): number {
  const raw =
    estimateTokens(system) +
    messages.reduce((total, m) => total + estimateTokens(m.content), 0) +
    TOKEN_BUDGET.perMessageTokens * (messages.length + 1);
  return Math.ceil(raw * (1 + TOKEN_BUDGET.safetyMargin));
}

/* ---------------- prompt parts ---------------- */

export type PromptPart =
  | { kind: "required"; text: string }
  | {
      kind: "shrinkable";
      /** Names the part in shortening notes, e.g. "workspace snapshot". */
      label: string;
      /** The part at full length. */
      text: string;
      /** Characters of content in `text` (excluding headings and separators). */
      size: number;
      /** The part with its content limited to `maxChars`, ending with a visible marker. */
      shorten: (maxChars: number) => string;
    };

export function requiredPart(text: string): PromptPart {
  return { kind: "required", text };
}

/** Cuts `text` to `maxChars` (at a line break when one is close) and says so. */
export function shortenWithMarker(text: string, maxChars: number, label: string): string {
  if (text.length <= maxChars) return text;
  let cut = text.slice(0, Math.max(0, maxChars));
  const lastBreak = cut.lastIndexOf("\n");
  if (lastBreak > maxChars * 0.8) cut = cut.slice(0, lastBreak);
  return `${cut}\n[Shortened to fit the model's context window: ${label} — included the first ${cut.length.toLocaleString("en")} of ${text.length.toLocaleString("en")} characters.]`;
}

/** A shrinkable part whose whole text is its content. */
export function shrinkablePart(label: string, text: string, prefix = "", suffix = ""): PromptPart {
  return {
    kind: "shrinkable",
    label,
    text: `${prefix}${text}${suffix}`,
    size: text.length,
    shorten: (maxChars) => `${prefix}${shortenWithMarker(text, maxChars, label)}${suffix}`,
  };
}

/** The workspace snapshot block used in system prompts; later lines are dropped first if it must shrink. */
export function workspaceSnapshotPart(snapshot: string): PromptPart {
  return shrinkablePart("workspace snapshot", snapshot, "\n\n<workspace_snapshot>\n", "\n</workspace_snapshot>");
}

export function joinParts(parts: readonly PromptPart[]): string {
  return parts.map((p) => p.text).join("");
}

/* ---------------- the planner ---------------- */

export type BudgetTurn = { role: "user" | "assistant"; content: string };

export type BudgetRequest = {
  /** The model's context window in tokens (prompt and reply together). */
  contextWindow: number;
  /** The most reply tokens policy allows for this kind of request. */
  maxReplyTokens: number;
  system: readonly PromptPart[];
  /** Earlier conversation turns, oldest first. May be dropped from the oldest end. */
  history?: readonly BudgetTurn[];
  /** Older turns already left out before planning (e.g. by a turn cap); included in the shortening note. */
  historyOmitted?: number;
  /** The final user message. */
  user: readonly PromptPart[];
  /** Reply allowance the planner gives up content to keep (see REPLY_FLOORS). Default 1,024. */
  replyFloor?: number;
  /** Who the refusal explanation addresses: a person's Lab message, or an agent request (default). */
  subject?: "lab" | "agent";
};

export type BudgetDiagnostics = {
  contextWindow: number;
  estimatedInputTokens: number;
  /** Reply tokens allowed; null when the request was refused. */
  replyTokenLimit: number | null;
  promptChars: number;
  /** What was shortened or left out, in plain words. Empty when nothing was. */
  notes: string[];
};

export type BudgetPlan =
  | {
      ok: true;
      system: string;
      messages: BudgetTurn[];
      maxOutputTokens: number;
      diagnostics: BudgetDiagnostics;
    }
  | { ok: false; code: "context_overflow"; message: string; diagnostics: BudgetDiagnostics };

type Rendered = { system: string; messages: BudgetTurn[]; estimate: number; chars: number };

/** Character caps per shrinkable part (null = full length), shared fairly: small parts stay whole. */
function shareCaps(sizes: number[], total: number, floor: number): number[] {
  const caps = new Array<number>(sizes.length).fill(0);
  const order = sizes.map((size, index) => ({ size, index })).sort((a, b) => a.size - b.size);
  let remaining = Math.max(0, total);
  order.forEach(({ size, index }, position) => {
    const share = Math.floor(remaining / (order.length - position));
    const cap = size <= share ? size : Math.max(floor, share);
    caps[index] = cap;
    remaining -= cap;
  });
  return caps;
}

/**
 * Refusal for a Lab message: names the message as the problem and gives a
 * rough character limit — what the message could be with everything else at
 * its minimum and the smallest reply, rounded down to the nearest 100.
 */
function labOverflowMessage(window: number, minReply: number, minimalSystem: string, user: readonly PromptPart[]): string {
  const userChars = user.reduce((n, p) => n + p.text.length, 0);
  const rawAvailable = (window - minReply) / (1 + TOKEN_BUDGET.safetyMargin);
  const fixed = estimateTokens(minimalSystem) + TOKEN_BUDGET.perMessageTokens * 2;
  const limit = Math.max(0, Math.floor(((rawAvailable - fixed) * TOKEN_BUDGET.charsPerToken) / 100) * 100);
  return `Your message is too long for the current model. With its ${window.toLocaleString("en")}-token context window, a message can be about ${limit.toLocaleString("en")} characters at most; yours has ${userChars.toLocaleString("en")}. Shorten it or split it into smaller messages.`;
}

function historyNote(dropped: number): string {
  return `\n\n[Earlier conversation shortened: ${dropped} older message${dropped === 1 ? " was" : "s were"} left out to fit the model's context window.]`;
}

/**
 * Fits a prompt into a model's context window, reserving room for the reply.
 * Pure: the same request always gives the same plan.
 */
export function planBudget(request: BudgetRequest): BudgetPlan {
  const window = Math.max(0, Math.floor(request.contextWindow));
  const policyReply = Math.max(0, Math.floor(request.maxReplyTokens));
  const minReply = Math.min(TOKEN_BUDGET.minReplyTokens, policyReply);
  const allParts = [...request.system, ...request.user];
  const shrinkIndexes = allParts.flatMap((p, i) => (p.kind === "shrinkable" ? [i] : []));
  const history = request.history ?? [];
  const omitted = Math.max(0, Math.floor(request.historyOmitted ?? 0));

  // The newest `count` history turns, starting with a user turn as providers expect.
  const keptTurns = (count: number): BudgetTurn[] => {
    let kept = history.slice(history.length - count);
    while (kept.length && kept[0].role !== "user") kept = kept.slice(1);
    return kept;
  };
  const droppedCount = (count: number) => omitted + history.length - keptTurns(count).length;

  const render = (caps: Map<number, number> | null, keptHistory: number): Rendered => {
    const text = (part: PromptPart, index: number) => {
      if (part.kind === "required" || !caps?.has(index)) return part.text;
      const cap = caps.get(index)!;
      return cap >= part.size ? part.text : part.shorten(cap);
    };
    const kept = keptTurns(keptHistory);
    const dropped = droppedCount(keptHistory);
    let system = request.system.map((p, i) => text(p, i)).join("");
    if (dropped > 0) system += historyNote(dropped);
    const user = request.user.map((p, i) => text(p, request.system.length + i)).join("");
    const messages = user ? [...kept, { role: "user" as const, content: user }] : kept;
    return {
      system,
      messages,
      estimate: estimatePromptTokens(system, messages),
      chars: system.length + messages.reduce((n, m) => n + m.content.length, 0),
    };
  };

  const notesFor = (caps: Map<number, number> | null, keptHistory: number): string[] => {
    const notes: string[] = [];
    const dropped = droppedCount(keptHistory);
    if (dropped > 0) notes.push(`Left out ${dropped} older conversation message${dropped === 1 ? "" : "s"}.`);
    for (const index of shrinkIndexes) {
      const part = allParts[index];
      const cap = caps?.get(index);
      if (part.kind === "shrinkable" && cap !== undefined && cap < part.size) {
        notes.push(`Shortened ${part.label}: kept ${cap.toLocaleString("en")} of ${part.size.toLocaleString("en")} characters.`);
      }
    }
    return notes;
  };

  const floorCaps = new Map(
    shrinkIndexes.map((i) => [i, Math.min((allParts[i] as { size: number }).size, TOKEN_BUDGET.minShrinkChars)]),
  );
  const minimal = render(floorCaps, 0);
  if (minimal.estimate + minReply > window) {
    return {
      ok: false,
      code: "context_overflow",
      message:
        request.subject === "lab"
          ? labOverflowMessage(window, minReply, minimal.system, request.user)
          : `This request is too large for the model's context window of ${window.toLocaleString("en")} tokens: its required parts (instructions, task and output rules) need about ${minimal.estimate.toLocaleString("en")} tokens, plus at least ${minReply.toLocaleString("en")} for the reply. Shorten the task or instructions, or use a model with a larger context window.`,
      diagnostics: {
        contextWindow: window,
        estimatedInputTokens: minimal.estimate,
        replyTokenLimit: null,
        promptChars: minimal.chars,
        notes: ["Refused before sending: the required parts do not fit."],
      },
    };
  }

  // The reply gives way first: content may use everything but the reply floor, so the allowance shrinks from the
  // policy limit towards the floor before any history or content is cut. Protected parts always get their room,
  // even if that leaves the reply below the floor (never below minReply, checked above).
  const replyFloor = Math.min(policyReply, Math.max(minReply, Math.floor(request.replyFloor ?? TOKEN_BUDGET.defaultReplyFloor)));
  const inputBudget = Math.min(window - minReply, Math.max(minimal.estimate, window - replyFloor));

  const finish = (rendered: Rendered, caps: Map<number, number> | null, keptHistory: number): BudgetPlan => {
    const maxOutputTokens = Math.min(policyReply, window - rendered.estimate);
    return {
      ok: true,
      system: rendered.system,
      messages: rendered.messages,
      maxOutputTokens,
      diagnostics: {
        contextWindow: window,
        estimatedInputTokens: rendered.estimate,
        replyTokenLimit: maxOutputTokens,
        promptChars: rendered.chars,
        notes: notesFor(caps, keptHistory),
      },
    };
  };

  // 1. Everything at full length.
  let kept = history.length;
  let rendered = render(null, kept);
  if (rendered.estimate <= inputBudget) return finish(rendered, null, kept);

  // 2. Drop the oldest conversation turns first.
  while (kept > 0) {
    kept -= 1;
    rendered = render(null, kept);
    if (rendered.estimate <= inputBudget) return finish(rendered, null, kept);
  }

  // 3. Shorten shrinkable parts, sharing the space fairly, until the prompt fits.
  const sizes = shrinkIndexes.map((i) => (allParts[i] as { size: number }).size);
  let total = sizes.reduce((a, b) => a + b, 0);
  for (let attempt = 0; attempt < 12 && shrinkIndexes.length; attempt++) {
    const overTokens = rendered.estimate - inputBudget;
    const overChars = Math.ceil((overTokens / (1 + TOKEN_BUDGET.safetyMargin)) * TOKEN_BUDGET.charsPerToken);
    total = Math.max(0, total - overChars - 64);
    const caps = shareCaps(sizes, total, TOKEN_BUDGET.minShrinkChars);
    const capMap = new Map(shrinkIndexes.map((index, k) => [index, caps[k]]));
    rendered = render(capMap, 0);
    if (rendered.estimate <= inputBudget) return finish(rendered, capMap, 0);
  }

  // 4. Every shrinkable part at its floor: fits by construction (checked above).
  return finish(minimal, floorCaps, 0);
}

/* ---------------- diagnostics for storage ---------------- */

/** The budget fields stored on agent runs and assistant messages. */
export type BudgetRecord = {
  estimatedInputTokens: number | null;
  contextWindow: number | null;
  replyTokenLimit: number | null;
  promptChars: number | null;
  budgetNotes: string | null;
  responseTruncated: boolean | null;
};

export function budgetRecord(diagnostics: BudgetDiagnostics, responseTruncated: boolean | null = null): BudgetRecord {
  return {
    estimatedInputTokens: diagnostics.estimatedInputTokens,
    contextWindow: diagnostics.contextWindow,
    replyTokenLimit: diagnostics.replyTokenLimit,
    promptChars: diagnostics.promptChars,
    budgetNotes: diagnostics.notes.length ? diagnostics.notes.join(" ") : null,
    responseTruncated,
  };
}
