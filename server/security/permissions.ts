import "server-only";
import { ACTIONS, type ActionId, type PolicyLimits } from "@/lib/domain/permissions";
import { MESSAGE_MAX_LENGTH } from "@/lib/domain/conversations";
import { getDb } from "../db/connection";
import { countRunsSince, sumRunTokensSince } from "../repositories/agent-tasks";
import { sumTokensSince } from "../repositories/conversations";
import type { WorkspaceContext } from "../workspace-context";

/**
 * Server-side permission enforcement. Every AI request and every action
 * that changes data on behalf of a plan passes through `authorize`.
 * Model output can never satisfy a protected check: confirmation must come
 * from a person's explicit request.
 */

const DEFAULT_DAILY_TOKEN_LIMIT = 300_000;

export function getPolicyLimits(): PolicyLimits {
  const configured = Number(process.env.EVOLUTION_AI_DAILY_TOKEN_LIMIT);
  return {
    maxMessageLength: MESSAGE_MAX_LENGTH,
    requestsPerMinute: 8,
    dailyTokenLimit:
      Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_DAILY_TOKEN_LIMIT,
    maxReplyTokens: 2048,
    maxPlanTokens: 4096,
    maxAgentTokens: 4096,
  };
}

export type Decision = { allowed: true } | { allowed: false; reason: string };

type AuthorizeOptions = {
  /** Set only when a person explicitly confirmed this specific action. */
  confirmed?: boolean;
};

function startOfTodayIso(): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}

function evaluate(ctx: WorkspaceContext, action: ActionId, options: AuthorizeOptions): Decision {
  const definition = ACTIONS[action];

  if (!definition.enabled) {
    return { allowed: false, reason: `“${definition.label}” is not available yet.` };
  }
  if (ctx.actor.type !== "user" && !definition.agentAllowed) {
    return { allowed: false, reason: `“${definition.label}” can only be performed by a person.` };
  }

  switch (definition.tier) {
    case "autonomous":
      return { allowed: true };

    case "protected":
      if (ctx.actor.type !== "user" || options.confirmed !== true) {
        return { allowed: false, reason: `“${definition.label}” requires your explicit confirmation.` };
      }
      return { allowed: true };

    case "policy": {
      // Non-AI policy actions carry their own limits, enforced by the service that performs them.
      if (!definition.usesAI) return { allowed: true };
      const limits = getPolicyLimits();
      const minuteAgo = new Date(Date.now() - 60_000).toISOString();
      if (aiRequestsSince(ctx, minuteAgo) >= limits.requestsPerMinute) {
        return {
          allowed: false,
          reason: `Rate limit reached (${limits.requestsPerMinute} requests per minute). Wait a moment and try again.`,
        };
      }
      const used = tokensSince(ctx, startOfTodayIso());
      if (used >= limits.dailyTokenLimit) {
        return {
          allowed: false,
          reason: `Today's AI token budget (${limits.dailyTokenLimit.toLocaleString("en")}) has been used. It resets at midnight.`,
        };
      }
      return { allowed: true };
    }
  }
}

/**
 * Chat requests to the AI provider. Each allowed one is logged when it is
 * permitted — immediately before the request is sent — so the log is the
 * record the per-minute rate limit counts. (Agent runs are counted from
 * `agent_runs`, which records each run as it starts.)
 */
const CHAT_REQUEST_ACTIONS: readonly ActionId[] = ["ai.reply", "ai.plan"];

const ALLOWED_REASON = {
  protected: "Explicitly confirmed by the user",
  chatRequest: "AI request within the rate and daily limits",
} as const;

/** Decides and records the decision. Denials, protected approvals and allowed chat requests are logged. */
export function authorize(ctx: WorkspaceContext, action: ActionId, options: AuthorizeOptions = {}): Decision {
  const decision = evaluate(ctx, action, options);
  const tier = ACTIONS[action].tier;
  const chatRequest = CHAT_REQUEST_ACTIONS.includes(action);

  if (!decision.allowed || tier === "protected" || chatRequest) {
    getDb()
      .prepare(
        `INSERT INTO authorization_log (id, workspace_id, actor_type, actor_id, action, tier, decision, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        crypto.randomUUID(),
        ctx.workspaceId,
        ctx.actor.type,
        ctx.actor.id,
        action,
        tier,
        decision.allowed ? "allowed" : "denied",
        !decision.allowed ? decision.reason : tier === "protected" ? ALLOWED_REASON.protected : ALLOWED_REASON.chatRequest,
        new Date().toISOString(),
      );
  }
  return decision;
}

/** Chat requests permitted since a time: new messages, plans and retries alike. */
function countChatRequestsSince(ctx: WorkspaceContext, sinceIso: string): number {
  const placeholders = CHAT_REQUEST_ACTIONS.map(() => "?").join(", ");
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS n FROM authorization_log
        WHERE workspace_id = ? AND decision = 'allowed' AND action IN (${placeholders}) AND created_at >= ?`,
    )
    .get(ctx.workspaceId, ...CHAT_REQUEST_ACTIONS, sinceIso);
  return Number(row?.n ?? 0);
}

/**
 * AI requests since a time — the shared per-minute rate limit. Chat requests
 * (including failed and retried replies) plus agent runs, each counted the
 * moment it is permitted or started, so simultaneous requests see each other.
 */
function aiRequestsSince(ctx: WorkspaceContext, sinceIso: string): number {
  return countChatRequestsSince(ctx, sinceIso) + countRunsSince(getDb(), ctx.workspaceId, sinceIso);
}

/** Tokens used by chat and agent runs since a time — shared daily budget. */
function tokensSince(ctx: WorkspaceContext, sinceIso: string): number {
  const db = getDb();
  return sumTokensSince(db, ctx.workspaceId, sinceIso) + sumRunTokensSince(db, ctx.workspaceId, sinceIso);
}

/** Today's usage, for display. */
export function getUsageToday(ctx: WorkspaceContext): { tokens: number; limit: number } {
  return { tokens: tokensSince(ctx, startOfTodayIso()), limit: getPolicyLimits().dailyTokenLimit };
}

/** AI requests counted against the per-minute rate limit right now (the last 60 seconds), for display. */
export function getRequestsThisMinute(ctx: WorkspaceContext): { used: number; limit: number } {
  const minuteAgo = new Date(Date.now() - 60_000).toISOString();
  return { used: aiRequestsSince(ctx, minuteAgo), limit: getPolicyLimits().requestsPerMinute };
}
