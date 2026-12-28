import "server-only";
import { io } from "next/cache";
import { requiredPart } from "@/lib/domain/token-budget";
import {
  dependencyHandoffParts,
  canCancel,
  canMarkDone,
  canRetry,
  wasMarkedDone,
  compareQueueOrder,
  coordinationRetryBlock,
  hasUsableResult,
  INCOMPLETE_RESULT_NOTE,
  TASK_LIMITS,
  type AgentTask,
  type TaskField,
  type TaskInput,
  type TaskStatus,
} from "@/lib/domain/agent-tasks";
import { executeAgent } from "../agents/runtime";
import { longestRequestTimeoutMs } from "../ai/config";
import { getDb, transaction } from "../db/connection";
import * as agentsRepo from "../repositories/agents";
import * as repo from "../repositories/agent-tasks";
import { findCoordination } from "../repositories/coordinations";
import { findObjective } from "../repositories/objectives";
import { findProject } from "../repositories/projects";
import { authorize } from "../security/permissions";
import type { WorkspaceContext } from "../workspace-context";
import { nowIso, type ServiceResult } from "./result";

/**
 * Task queue and execution tracking. There is no background worker: work
 * runs only when a person starts it (one task, or a bounded batch from the
 * queue), inside that request. Every state change is guarded so a task can
 * never run twice at once.
 */

type Failure = { ok: false; message: string };
type Denied = { ok: false; reason: "denied"; message: string };

/* ---------------- recovery ---------------- */

/** Safety margin added to the longest provider timeout (time spent before and after the AI request itself). */
export const STALE_RUN_MARGIN_MS = 2 * 60_000;

/**
 * How old a still-running run must be before it is treated as interrupted:
 * the longest any AI request is allowed to take with the current settings
 * (see `longestRequestTimeoutMs`), plus `STALE_RUN_MARGIN_MS`. A run that is
 * slow but still within its provider's timeout is therefore never recovered.
 * With the defaults that is 90 s + 2 min = 3.5 min; with
 * LOCAL_AI_TIMEOUT_MS=300000 it is 7 min (at most 12 min).
 */
export function staleRunCutoffMs(): number {
  return longestRequestTimeoutMs() + STALE_RUN_MARGIN_MS;
}

/**
 * Marks runs and tasks left `running` by a stopped server (or a request that
 * outlived every timeout) as failed — a run and its task together.
 */
export function recoverInterruptedRuns(ctx: WorkspaceContext): void {
  const cutoff = new Date(Date.now() - staleRunCutoffMs()).toISOString();
  transaction((db) => {
    const now = nowIso();
    repo.failStaleRuns(db, ctx.workspaceId, cutoff, now);
    for (const id of repo.listStaleRunningTasks(db, ctx.workspaceId, cutoff)) {
      repo.transitionTask(db, ctx.workspaceId, id, ["running"], "failed", now, {
        errorCode: "interrupted",
        errorMessage:
          "The run was interrupted before it finished (for example, the server restarted or the AI provider took longer than allowed). You can retry it.",
      });
    }
  });
}

/* ---------------- reads ---------------- */

export async function listTasks(ctx: WorkspaceContext, filter: { status?: TaskStatus } = {}) {
  await io();
  recoverInterruptedRuns(ctx);
  const db = getDb();
  return {
    tasks: repo.listTasks(db, ctx.workspaceId, filter).reverse(),
    counts: repo.countTasksByStatus(db, ctx.workspaceId),
  };
}

export async function getTaskDetail(ctx: WorkspaceContext, id: string) {
  await io();
  recoverInterruptedRuns(ctx);
  const db = getDb();
  const task = repo.findTask(db, ctx.workspaceId, id);
  if (!task) return null;
  const dependencies = task.dependsOn
    .map((dependencyId) => repo.findTask(db, ctx.workspaceId, dependencyId))
    .filter((t): t is AgentTask => t !== null);
  const coordination = task.coordinationId ? findCoordination(db, ctx.workspaceId, task.coordinationId) : null;
  return {
    task,
    dependencies,
    readiness: loadReadiness(ctx, task),
    /** Set when the task's coordination no longer lets it run, so Retry is not offered. */
    retryBlock: coordinationRetryBlock(coordination?.status),
    runs: repo.listRuns(db, ctx.workspaceId, { taskId: id, limit: 30 }),
    events: agentsRepo.listAgentEvents(db, ctx.workspaceId, { entityId: id, limit: 20 }),
  };
}

/** Assignable agents (not archived), for selects. */
export async function listAssignableAgents(ctx: WorkspaceContext) {
  await io();
  return agentsRepo
    .listAgents(getDb(), ctx.workspaceId)
    .filter((agent) => agent.status !== "archived")
    .map((agent) => ({ id: agent.id, name: agent.name, role: agent.role, status: agent.status }));
}

/* ---------------- readiness ---------------- */

export type Readiness = { ready: true } | { ready: false; reason: string };

/**
 * Whether a task may start now. Pure, so the UI and the server agree.
 *
 * Fails closed: every id in `task.dependsOn` must be present in
 * `dependencies` (a dependency that can no longer be found blocks the task),
 * and each must have completed with a recorded result.
 */
export function readiness(task: AgentTask, dependencies: AgentTask[], coordinationStatus?: string | null): Readiness {
  if (task.status !== "pending" && task.status !== "queued") {
    return { ready: false, reason: `This task is ${task.status}.` };
  }
  if (!task.agentId) return { ready: false, reason: "Assign an agent first." };
  if (coordinationStatus && coordinationStatus !== "active") {
    return { ready: false, reason: "The coordination plan must be approved first." };
  }
  const found = new Set(dependencies.map((d) => d.id));
  const missing = task.dependsOn.filter((id) => !found.has(id));
  if (missing.length) {
    return {
      ready: false,
      reason:
        missing.length === 1
          ? "A task this one depends on can no longer be found, so it cannot run."
          : `${missing.length} tasks this one depends on can no longer be found, so it cannot run.`,
    };
  }
  const blocking = dependencies.filter((d) => task.dependsOn.includes(d.id) && !hasUsableResult(d));
  if (blocking.length) {
    const describe = (d: AgentTask) => `“${d.title}” (${d.status === "completed" ? "completed without a result" : d.status})`;
    return { ready: false, reason: `Waiting for: ${blocking.map(describe).join(", ")}.` };
  }
  return { ready: true };
}

/** A task's direct dependencies, in the order they were declared; missing ones are left out (readiness then blocks). */
function loadDependencies(ctx: WorkspaceContext, task: AgentTask): AgentTask[] {
  const db = getDb();
  return task.dependsOn
    .map((id) => repo.findTask(db, ctx.workspaceId, id))
    .filter((t): t is AgentTask => t !== null);
}

function loadReadiness(ctx: WorkspaceContext, task: AgentTask, dependencies = loadDependencies(ctx, task)): Readiness {
  const coordination = task.coordinationId ? findCoordination(getDb(), ctx.workspaceId, task.coordinationId) : null;
  return readiness(task, dependencies, coordination?.status ?? null);
}

/* ---------------- task management ---------------- */

function guard(ctx: WorkspaceContext): Denied | null {
  const decision = authorize(ctx, "tasks.manage");
  return decision.allowed ? null : { ok: false, reason: "denied", message: decision.reason };
}

/** Checks that referenced agent, project and objective exist in this workspace and fit together. */
function validateReferences(ctx: WorkspaceContext, input: TaskInput) {
  const db = getDb();
  const fieldErrors: Partial<Record<TaskField, string>> = {};
  let projectId = input.projectId;
  if (input.agentId) {
    const agent = agentsRepo.findAgent(db, ctx.workspaceId, input.agentId);
    if (!agent) fieldErrors.agentId = "That agent no longer exists.";
    else if (agent.status === "archived") fieldErrors.agentId = "Archived agents cannot take tasks.";
  }
  if (projectId && !findProject(db, ctx.workspaceId, projectId)) fieldErrors.projectId = "That project no longer exists.";
  if (input.objectiveId) {
    const objective = findObjective(db, ctx.workspaceId, input.objectiveId);
    if (!objective) fieldErrors.objectiveId = "That objective no longer exists.";
    else if (projectId && objective.projectId !== projectId)
      fieldErrors.objectiveId = "This objective belongs to a different project.";
    else projectId = objective.projectId;
  }
  return { fieldErrors, projectId };
}

export function createTask(ctx: WorkspaceContext, input: TaskInput): ServiceResult<{ id: string }, TaskField> | Denied {
  const denied = guard(ctx);
  if (denied) return denied;
  const { fieldErrors, projectId } = validateReferences(ctx, input);
  if (Object.keys(fieldErrors).length) return { ok: false, reason: "invalid", fieldErrors };

  return transaction((db) => {
    const now = nowIso();
    const id = repo.insertTask(
      db,
      ctx.workspaceId,
      { ...input, projectId, coordinationId: null, createdBy: `${ctx.actor.type}:${ctx.actor.id}` },
      now,
    );
    agentsRepo.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "task", entityId: id, action: "created", summary: `Created task “${input.title}”` },
      now,
    );
    return { ok: true, value: { id } };
  });
}

export function assignTask(ctx: WorkspaceContext, taskId: string, agentId: string | null): { ok: true } | Failure {
  const denied = guard(ctx);
  if (denied) return denied;
  return transaction((db) => {
    const task = repo.findTask(db, ctx.workspaceId, taskId);
    if (!task) return { ok: false, message: "This task no longer exists." };
    if (!["pending", "queued", "failed"].includes(task.status)) {
      return { ok: false, message: `A ${task.status} task cannot be reassigned.` };
    }
    let agentName = "nobody";
    if (agentId) {
      const agent = agentsRepo.findAgent(db, ctx.workspaceId, agentId);
      if (!agent || agent.status === "archived") return { ok: false, message: "Choose an existing, non-archived agent." };
      agentName = `“${agent.name}”`;
    }
    const now = nowIso();
    repo.assignTask(db, ctx.workspaceId, taskId, agentId, now);
    agentsRepo.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "task", entityId: taskId, action: "assigned", summary: `Assigned “${task.title}” to ${agentName}` },
      now,
    );
    return { ok: true };
  });
}

export function queueTask(ctx: WorkspaceContext, taskId: string): { ok: true } | Failure {
  const denied = guard(ctx);
  if (denied) return denied;
  const task = repo.findTask(getDb(), ctx.workspaceId, taskId);
  if (!task) return { ok: false, message: "This task no longer exists." };
  if (task.status !== "pending") return { ok: false, message: `Only pending tasks can be queued (this one is ${task.status}).` };
  if (!task.agentId) return { ok: false, message: "Assign an agent before queueing." };
  return transaction((db) => {
    const now = nowIso();
    if (!repo.transitionTask(db, ctx.workspaceId, taskId, ["pending"], "queued", now)) {
      return { ok: false, message: "This task changed in the meantime. Refresh and try again." };
    }
    agentsRepo.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "task", entityId: taskId, action: "queued", summary: `Queued “${task.title}”` },
      now,
    );
    return { ok: true };
  });
}

export function cancelTask(ctx: WorkspaceContext, taskId: string): { ok: true } | Failure {
  const denied = guard(ctx);
  if (denied) return denied;
  const task = repo.findTask(getDb(), ctx.workspaceId, taskId);
  if (!task) return { ok: false, message: "This task no longer exists." };
  if (!canCancel(task)) {
    return {
      ok: false,
      message:
        task.status === "running"
          ? "A running task cannot be interrupted; it will finish or time out."
          : `A ${task.status} task cannot be cancelled.`,
    };
  }
  return transaction((db) => {
    const now = nowIso();
    if (!repo.transitionTask(db, ctx.workspaceId, taskId, ["pending", "queued"], "cancelled", now)) {
      return { ok: false, message: "This task changed in the meantime. Refresh and try again." };
    }
    agentsRepo.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "task", entityId: taskId, action: "cancelled", summary: `Cancelled “${task.title}”` },
      now,
    );
    return { ok: true };
  });
}

/** Ticks off a task the owner did themselves. Only the owner can say so, never the engine or an agent. */
export function markTaskDone(ctx: WorkspaceContext, taskId: string): { ok: true } | Failure {
  const denied = guard(ctx);
  if (denied) return denied;
  if (ctx.actor.type !== "user") return { ok: false, message: "Only you can mark a task as done." };
  const task = repo.findTask(getDb(), ctx.workspaceId, taskId);
  if (!task) return { ok: false, message: "This task no longer exists." };
  if (!canMarkDone(task)) {
    return { ok: false, message: task.coordinationId ? "This task belongs to a coordination, so its agent finishes it." : `A ${task.status} task cannot be marked as done.` };
  }
  return transaction((db) => {
    const now = nowIso();
    if (!repo.transitionTask(db, ctx.workspaceId, taskId, ["pending", "queued", "failed"], "completed", now)) {
      return { ok: false, message: "This task changed in the meantime. Refresh and try again." };
    }
    agentsRepo.recordAgentEvent(db, ctx.workspaceId, ctx.actor, { entityType: "task", entityId: taskId, action: "completed", summary: `You finished “${task.title}”` }, now);
    return { ok: true };
  });
}

/** Takes back "Mark as done". A task an agent finished keeps its result and is not reopened. */
export function reopenTask(ctx: WorkspaceContext, taskId: string): { ok: true } | Failure {
  const denied = guard(ctx);
  if (denied) return denied;
  if (ctx.actor.type !== "user") return { ok: false, message: "Only you can reopen a task." };
  const task = repo.findTask(getDb(), ctx.workspaceId, taskId);
  if (!task) return { ok: false, message: "This task no longer exists." };
  if (!wasMarkedDone(task)) return { ok: false, message: "Only a task you marked as done can be reopened." };
  return transaction((db) => {
    const now = nowIso();
    // A task whose agent runs failed goes back to failed, so its attempts still count.
    if (!repo.transitionTask(db, ctx.workspaceId, taskId, ["completed"], task.attempts > 0 ? "failed" : "pending", now)) {
      return { ok: false, message: "This task changed in the meantime. Refresh and try again." };
    }
    agentsRepo.recordAgentEvent(db, ctx.workspaceId, ctx.actor, { entityType: "task", entityId: taskId, action: "reopened", summary: `Reopened “${task.title}”` }, now);
    return { ok: true };
  });
}

export function retryTask(ctx: WorkspaceContext, taskId: string): { ok: true } | Failure {
  const denied = guard(ctx);
  if (denied) return denied;
  const task = repo.findTask(getDb(), ctx.workspaceId, taskId);
  if (!task) return { ok: false, message: "This task no longer exists." };
  if (!canRetry(task)) {
    return {
      ok: false,
      message:
        task.status === "failed"
          ? `This task already used all ${TASK_LIMITS.maxAttempts} attempts. Create a new task to try again.`
          : "Only failed tasks can be retried.",
    };
  }
  return transaction((db) => {
    // A coordination task can only run while its coordination is active; re-queueing it otherwise would leave it stuck.
    const coordination = task.coordinationId ? findCoordination(db, ctx.workspaceId, task.coordinationId) : null;
    const blocked = coordinationRetryBlock(coordination?.status);
    if (blocked) return { ok: false, message: blocked };
    const now = nowIso();
    if (!repo.transitionTask(db, ctx.workspaceId, taskId, ["failed"], "queued", now)) {
      return { ok: false, message: "This task changed in the meantime. Refresh and try again." };
    }
    agentsRepo.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "task", entityId: taskId, action: "retried", summary: `Re-queued “${task.title}” after a failure` },
      now,
    );
    return { ok: true };
  });
}

/* ---------------- execution ---------------- */

export type RunOutcome =
  | { ok: true; status: "completed" | "failed"; message: string }
  | { ok: false; code: "not_found" | "not_ready" | "denied" | "conflict" | "agent_inactive"; message: string };

/** Runs one task now. Only a person can trigger this; agents cannot start runs. */
export async function runTask(ctx: WorkspaceContext, taskId: string): Promise<RunOutcome> {
  recoverInterruptedRuns(ctx);
  const db = getDb();
  const task = repo.findTask(db, ctx.workspaceId, taskId);
  if (!task) return { ok: false, code: "not_found", message: "This task no longer exists." };
  // The same dependency records are used for the readiness check and the handoff below.
  const dependencies = loadDependencies(ctx, task);
  const ready = loadReadiness(ctx, task, dependencies);
  if (!ready.ready) return { ok: false, code: "not_ready", message: ready.reason };
  if (task.attempts >= TASK_LIMITS.maxAttempts) {
    return { ok: false, code: "not_ready", message: `This task already used all ${TASK_LIMITS.maxAttempts} attempts.` };
  }
  const agent = agentsRepo.findAgent(db, ctx.workspaceId, task.agentId!);
  if (!agent) return { ok: false, code: "not_ready", message: "The assigned agent no longer exists." };

  const coordination = task.coordinationId ? findCoordination(db, ctx.workspaceId, task.coordinationId) : null;
  // The task itself is required; dependency results may be shortened (with a marker) to fit the context window.
  const prompt = [
    requiredPart(
      [
        `Task: ${task.title}`,
        `Priority: ${task.priority}`,
        task.projectName ? `Project: ${task.projectName}` : "",
        task.objectiveTitle ? `Objective: ${task.objectiveTitle}` : "",
        coordination ? `This task is part of a shared goal: ${coordination.goal}` : "",
        `\nWhat to produce:\n${task.description}`,
      ]
        .filter(Boolean)
        .join("\n"),
    ),
    ...dependencyHandoffParts(dependencies),
  ];

  const result = await executeAgent({
    ctx,
    agent,
    purpose: "task",
    taskId: task.id,
    coordinationId: task.coordinationId,
    prompt,
    focusProjectId: task.projectId,
    claim: () => repo.transitionTask(db, ctx.workspaceId, task.id, ["pending", "queued"], "running", nowIso()),
  });

  if (!result.ok && result.runId === null) {
    // Refused before any work started (permission, inactive agent, or a concurrent start): the task is unchanged.
    const code = result.code === "denied" || result.code === "conflict" || result.code === "agent_inactive" ? result.code : "not_ready";
    return { ok: false, code, message: result.message };
  }

  if (!result.ok && result.code === "interrupted") {
    // Recovery already failed this run and its task together. Leave the task alone: it may have been retried since.
    return { ok: true, status: "failed", message: result.message };
  }

  // The agent records its own outcome — the only write it is allowed to make.
  const agentCtx: WorkspaceContext = { workspaceId: ctx.workspaceId, actor: { type: "agent", id: agent.id } };
  const recording = authorize(agentCtx, "tasks.record_result");
  const now = nowIso();
  return transaction((tx): RunOutcome => {
    if (result.ok && recording.allowed) {
      const output = result.truncated ? `${result.text}\n\n${INCOMPLETE_RESULT_NOTE}` : result.text;
      const recorded = repo.transitionTask(tx, ctx.workspaceId, task.id, ["running"], "completed", now, {
        result: output,
        errorCode: null,
        errorMessage: null,
      });
      if (!recorded) {
        // The task left `running` while the agent worked: never report success, and fail the run so both agree.
        const message = "The task changed while the agent was working, so its result was not applied. You can retry it.";
        repo.failFinishedRun(tx, ctx.workspaceId, result.runId, "not_applied", message);
        return { ok: true, status: "failed", message };
      }
      agentsRepo.recordAgentEvent(
        tx,
        ctx.workspaceId,
        agentCtx.actor,
        { entityType: "task", entityId: task.id, action: "completed", summary: `${agent.name} completed “${task.title}”` },
        now,
      );
      return { ok: true, status: "completed", message: `${agent.name} completed “${task.title}”.` };
    }
    const code = result.ok ? "denied" : result.code;
    const message = result.ok ? "The agent was not allowed to record its result." : result.message;
    if (result.ok) repo.failFinishedRun(tx, ctx.workspaceId, result.runId, code, message);
    if (!repo.transitionTask(tx, ctx.workspaceId, task.id, ["running"], "failed", now, { errorCode: code, errorMessage: message })) {
      // Already moved on (e.g. recovered as interrupted): its recorded state stands.
      return { ok: true, status: "failed", message };
    }
    // Refused before sending: nothing ran, so the attempt is given back. Batches never pick up failed tasks, so
    // there is no automatic retry; a person may retry after shortening the task or raising the context window.
    if (code === "context_overflow") repo.refundAttempt(tx, ctx.workspaceId, task.id);
    agentsRepo.recordAgentEvent(
      tx,
      ctx.workspaceId,
      { type: "system", id: "runtime" },
      { entityType: "task", entityId: task.id, action: "failed", summary: `“${task.title}” failed: ${message}` },
      now,
    );
    return { ok: true, status: "failed", message };
  });
}

export type BatchOutcome = {
  completed: number;
  failed: number;
  stoppedReason: string | null;
  messages: string[];
};

/**
 * Runs up to TASK_LIMITS.runBatch ready tasks, one after another, in
 * priority order. Bounded by design: no recursion, no follow-up scheduling.
 */
export async function runReadyTasks(
  ctx: WorkspaceContext,
  scope: { coordinationId?: string; queuedOnly?: boolean },
): Promise<BatchOutcome> {
  recoverInterruptedRuns(ctx);
  const db = getDb();
  const candidates = repo
    .listTasks(db, ctx.workspaceId, { coordinationId: scope.coordinationId })
    .filter((task) => (scope.queuedOnly ? task.status === "queued" : task.status === "pending" || task.status === "queued"))
    .filter((task) => loadReadiness(ctx, task).ready && task.attempts < TASK_LIMITS.maxAttempts)
    .sort(compareQueueOrder)
    .slice(0, TASK_LIMITS.runBatch);

  const outcome: BatchOutcome = { completed: 0, failed: 0, stoppedReason: null, messages: [] };
  if (candidates.length === 0) {
    outcome.stoppedReason = scope.queuedOnly ? "No queued tasks are ready to run." : "No tasks are ready to run.";
    return outcome;
  }
  for (const task of candidates) {
    const result = await runTask(ctx, task.id);
    if (!result.ok) {
      if (result.code === "denied") {
        outcome.stoppedReason = result.message;
        break;
      }
      outcome.messages.push(`Skipped “${task.title}”: ${result.message}`);
      continue;
    }
    if (result.status === "completed") outcome.completed++;
    else {
      outcome.failed++;
      outcome.messages.push(`“${task.title}” failed: ${result.message}`);
    }
  }
  return outcome;
}
