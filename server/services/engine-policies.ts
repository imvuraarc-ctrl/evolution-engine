import "server-only";
import { TASK_LIMITS, compareQueueOrder } from "@/lib/domain/agent-tasks";
import { isQuiet, isTime, localDate, minutesOf } from "@/lib/domain/engine";
import { getProviderFor } from "../ai";
import { getDb } from "../db/connection";
import * as agentsRepo from "../repositories/agents";
import * as tasksRepo from "../repositories/agent-tasks";
import * as engineRepo from "../repositories/engine";
import { engineUsageToday } from "../security/permissions";
import { engineContext, type WorkspaceContext } from "../workspace-context";
import { runTask } from "./agent-tasks";
import { nowIso } from "./result";

/**
 * Tier 2: rules the owner sets once (docs/social/feed.md §C). Today one kind
 * exists: "Run <agent>'s ready tasks every day at <time>". A rule runs as the
 * `engine` actor with the rule's id attached; the permission layer checks
 * that the rule exists and is on at that moment. Each run is an action card
 * that names its rule. A rule can never cover a protected action: an agent
 * pinned to a cloud provider makes an approval request instead.
 */

export const POLICY_KINDS = ["run_agent_tasks"] as const;

export type PolicyResult = { ok: true; message: string; id?: string } | { ok: false; message: string };

export function createRunAgentPolicy(ctx: WorkspaceContext, agentId: string, time: string): PolicyResult {
  if (ctx.actor.type !== "user") return { ok: false, message: "Only you can write a rule." };
  if (!isTime(time)) return { ok: false, message: "Choose a time, like 08:00." };
  const db = getDb();
  const agent = agentsRepo.findAgent(db, ctx.workspaceId, agentId);
  if (!agent || agent.status === "archived") return { ok: false, message: "Choose one of your agents." };
  const id = engineRepo.insertPolicy(
    db,
    ctx.workspaceId,
    {
      description: `Run ${agent.name}'s ready tasks every day at ${time}`,
      actionKind: "run_agent_tasks",
      parameters: { agentId, time },
      schedule: `daily@${time}`,
      dailyLimit: 1,
    },
    nowIso(),
  );
  return { ok: true, message: "Rule saved. It runs from its next time on.", id };
}

export function setPolicyEnabled(ctx: WorkspaceContext, id: string, enabled: boolean): PolicyResult {
  if (ctx.actor.type !== "user") return { ok: false, message: "Only you can change a rule." };
  return engineRepo.setPolicyEnabled(getDb(), ctx.workspaceId, id, enabled, nowIso()) ? { ok: true, message: enabled ? "Rule on." : "Rule off." } : { ok: false, message: "That rule is gone." };
}

export function deletePolicy(ctx: WorkspaceContext, id: string): PolicyResult {
  if (ctx.actor.type !== "user") return { ok: false, message: "Only you can remove a rule." };
  return engineRepo.deletePolicy(getDb(), ctx.workspaceId, id) ? { ok: true, message: "Rule removed." } : { ok: false, message: "That rule is gone." };
}

const policySlot = (policyId: string, now: Date) => `policy:${policyId}:${localDate(now)}`;

/** Rules whose time has passed today and that have not run today (paused and quiet hours stop them). */
export function duePolicies(workspaceId: string, now: Date): engineRepo.EnginePolicy[] {
  const db = getDb();
  const consent = engineRepo.getConsent(db, workspaceId, now.toISOString());
  if (consent.paused || isQuiet(now, consent.quietStart, consent.quietEnd)) return [];
  // While the engine's own share is used up, a rule waits (its day's slot stays unclaimed) instead of failing.
  const usage = engineUsageToday(engineContext(workspaceId));
  if (usage.requestsThisMinute >= usage.rateLimit || usage.tokens >= usage.limit) return [];
  const minutes = now.getHours() * 60 + now.getMinutes();
  return engineRepo
    .listPolicies(db, workspaceId)
    .filter((p) => p.enabled && p.actionKind === "run_agent_tasks")
    .filter((p) => typeof p.parameters.time === "string" && isTime(p.parameters.time) && minutesOf(p.parameters.time) <= minutes)
    .filter((p) => !engineRepo.hasRunForSlot(db, workspaceId, policySlot(p.id, now)));
}

/** Runs one rule now (from the scheduler, or after the owner approved its cloud use). */
export async function runPolicy(workspaceId: string, policyId: string, options: { now?: Date; cloudApproved?: boolean; slot?: string } = {}): Promise<PolicyResult> {
  const db = getDb();
  const now = options.now ?? new Date();
  const policy = engineRepo.findPolicy(db, workspaceId, policyId);
  if (!policy?.enabled) return { ok: false, message: "That rule is off or gone." };
  const agent = agentsRepo.findAgent(db, workspaceId, String(policy.parameters.agentId ?? ""));
  const slot = options.slot ?? policySlot(policy.id, now);
  const resolved = agent ? getProviderFor(agent.provider === "default" ? null : agent.provider, agent.model) : null;
  const runId = engineRepo.claimRun(
    db,
    workspaceId,
    { trigger: "policy", slot, postId: null, provider: resolved?.ok ? resolved.provider.id : null, model: resolved?.ok ? resolved.provider.model : null },
    nowIso(),
  );
  if (!runId) return { ok: false, message: "This rule already ran today." };
  const finish = (status: "succeeded" | "skipped" | "failed", message: string) => {
    engineRepo.finishRun(db, runId, { status, errorMessage: status === "succeeded" ? null : message, inputTokens: 0, outputTokens: 0 }, nowIso());
  };

  if (!agent || agent.status !== "active") {
    finish("skipped", "The rule's agent is not active.");
    return { ok: false, message: "The rule's agent is not active." };
  }
  if (resolved?.ok && resolved.provider.id !== "local" && !options.cloudApproved) {
    const key = `policy_run:${slot}`;
    if (!engineRepo.hasPendingApproval(db, workspaceId, "ai.cloud", key)) {
      engineRepo.insertApproval(
        db,
        workspaceId,
        {
          actionId: "ai.cloud",
          payload: { key, kind: "policy_run", policyId: policy.id, slot: `${slot}:approved` },
          summary: `Send ${agent.name}'s ready tasks to ${resolved.provider.label} so your rule can run them today.`,
          leavesMachine: true,
          reason: `Your rule “${policy.description}”. ${agent.name} uses ${resolved.provider.label}, which runs outside this machine.`,
          sources: [],
        },
        nowIso(),
      );
    }
    finish("skipped", "Waiting for your approval to use the cloud provider.");
    return { ok: false, message: "Waiting for your approval." };
  }

  const ctx = engineContext(workspaceId, policy.id);
  const tasks = tasksRepo
    .listTasks(db, workspaceId)
    .filter((t) => t.agentId === agent.id && (t.status === "pending" || t.status === "queued") && t.coordinationId === null && t.attempts < TASK_LIMITS.maxAttempts)
    .sort(compareQueueOrder)
    .slice(0, TASK_LIMITS.runBatch);
  if (tasks.length === 0) {
    finish("skipped", `${agent.name} had no ready tasks.`);
    return { ok: true, message: `${agent.name} had no ready tasks.` };
  }
  const results: string[] = [];
  let completed = 0;
  let ran = 0;
  let refused: string | null = null;
  for (const task of tasks) {
    const outcome = await runTask(ctx, task.id);
    if (!outcome.ok && outcome.code === "denied") {
      refused = outcome.message;
      break;
    }
    ran++;
    if (outcome.ok && outcome.status === "completed") completed++;
    results.push(`“${task.title}”: ${outcome.ok ? outcome.status : outcome.message}`);
  }
  if (ran === 0) {
    // Nothing ran (refused by a limit): said plainly on the run, no action to show or undo.
    finish("skipped", refused ?? "Nothing ran.");
    return { ok: false, message: refused ?? "Nothing ran." };
  }
  engineRepo.insertAction(
    db,
    workspaceId,
    {
      tier: "policy",
      policyId: policy.id,
      kind: "run_agent",
      summary: `I ran ${agent.name} on ${ran} ready ${ran === 1 ? "task" : "tasks"}: ${completed} completed.`,
      reason: `${results.join(" · ")}${refused ? ` · The rest waited: ${refused}` : ""}. Runs can't be undone; they only wrote text inside your workspace.`,
      sources: tasks.slice(0, ran).map((t) => ({ kind: "task" as const, id: t.id })),
      undo: null,
      runId,
    },
    nowIso(),
  );
  finish("succeeded", "");
  return { ok: true, message: `Ran ${ran} ${ran === 1 ? "task" : "tasks"}.` };
}

export function listPoliciesFor(ctx: WorkspaceContext) {
  return engineRepo.listPolicies(getDb(), ctx.workspaceId);
}
