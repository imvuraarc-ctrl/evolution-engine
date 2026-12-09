import "server-only";
import { ACTIONS, type ActionId, type PolicyLimits } from "@/lib/domain/permissions";
import { MESSAGE_MAX_LENGTH } from "@/lib/domain/conversations";
import { getDb } from "../db/connection";
import { countRunsSince, sumRunTokensSince } from "../repositories/agent-tasks";
import { countUserMessagesSince, sumTokensSince } from "../repositories/conversations";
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

/** Decides and records the decision. Denials and protected approvals are logged. */
export function authorize(ctx: WorkspaceContext, action: ActionId, options: AuthorizeOptions = {}): Decision {
  const decision = evaluate(ctx, action, options);
  const tier = ACTIONS[action].tier;

  if (!decision.allowed || tier === "protected") {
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
        decision.allowed ? "Explicitly confirmed by the user" : decision.reason,
        new Date().toISOString(),
      );
  }
  return decision;
}

/** AI requests (chat messages and agent runs) since a time — shared rate limit. */
function aiRequestsSince(ctx: WorkspaceContext, sinceIso: string): number {
  const db = getDb();
  return countUserMessagesSince(db, ctx.workspaceId, sinceIso) + countRunsSince(db, ctx.workspaceId, sinceIso);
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
