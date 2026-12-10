import "server-only";
import { io } from "next/cache";
import { ROLE_DEFINITIONS, SPECIALIST_ROLES } from "@/lib/domain/agents";
import { requiredPart } from "@/lib/domain/token-budget";
import { buildReportInput, TASK_LIMITS, type AgentTask } from "@/lib/domain/agent-tasks";
import {
  isValidTaskLimit,
  parseCoordinationProposal,
  PROPOSAL_JSON_SHAPE,
  type CoordinationField,
  type CoordinationInput,
  type CoordinationProposal,
} from "@/lib/domain/coordination";
import { executeAgent } from "../agents/runtime";
import { getDb, transaction } from "../db/connection";
import * as agentsRepo from "../repositories/agents";
import * as tasksRepo from "../repositories/agent-tasks";
import * as repo from "../repositories/coordinations";
import { findObjective } from "../repositories/objectives";
import { findProject } from "../repositories/projects";
import { authorize } from "../security/permissions";
import type { WorkspaceContext } from "../workspace-context";
import { readiness, recoverInterruptedRuns, runReadyTasks, type BatchOutcome } from "./agent-tasks";
import { nowIso, type ServiceResult } from "./result";

/**
 * Multi-agent coordination, deliberately controlled:
 * - the coordinator agent makes exactly one AI request per step;
 * - its proposal is capped by the coordination's own task limit (1–8, chosen
 *   by a person at creation); a larger proposal is rejected, never cut down;
 * - dependencies may only point to earlier tasks;
 * - proposed tasks cannot run until a person approves (protected action);
 * - tasks run in bounded batches that a person starts;
 * - no agent can trigger another run, spawn agents or loop.
 */

type Failure = { ok: false; message: string };
type Denied = { ok: false; reason: "denied"; message: string };

/* ---------------- reads ---------------- */

export async function listCoordinations(ctx: WorkspaceContext) {
  await io();
  return repo.listCoordinations(getDb(), ctx.workspaceId);
}

export async function getCoordinationDetail(ctx: WorkspaceContext, id: string) {
  await io();
  recoverInterruptedRuns(ctx);
  const db = getDb();
  const coordination = repo.findCoordination(db, ctx.workspaceId, id);
  if (!coordination) return null;
  const tasks = tasksRepo.listTasks(db, ctx.workspaceId, { coordinationId: id });
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return {
    coordination,
    tasks: tasks.map((task) => ({
      task,
      readiness: readiness(
        task,
        task.dependsOn.map((d) => byId.get(d)).filter((t): t is AgentTask => Boolean(t)),
        coordination.status,
      ),
    })),
    runs: tasksRepo.listRuns(db, ctx.workspaceId, { coordinationId: id, limit: 40 }),
    events: agentsRepo.listAgentEvents(db, ctx.workspaceId, { entityId: id, limit: 20 }),
  };
}

/** Active coordinator agents, for the create form. */
export async function listCoordinators(ctx: WorkspaceContext) {
  await io();
  return agentsRepo
    .listAgents(getDb(), ctx.workspaceId)
    .filter((agent) => agent.role === "coordinator" && agent.status === "active")
    .map((agent) => ({ id: agent.id, name: agent.name }));
}

/* ---------------- create & lifecycle ---------------- */

function guard(ctx: WorkspaceContext): Denied | null {
  const decision = authorize(ctx, "tasks.manage");
  return decision.allowed ? null : { ok: false, reason: "denied", message: decision.reason };
}

export function createCoordination(
  ctx: WorkspaceContext,
  input: CoordinationInput,
): ServiceResult<{ id: string }, CoordinationField> | Denied {
  const denied = guard(ctx);
  if (denied) return denied;
  const db = getDb();
  const fieldErrors: Partial<Record<CoordinationField, string>> = {};
  const coordinator = agentsRepo.findAgent(db, ctx.workspaceId, input.coordinatorAgentId);
  if (!coordinator || coordinator.role !== "coordinator" || coordinator.status !== "active") {
    fieldErrors.coordinatorAgentId = "Choose an active coordinator agent.";
  }
  if (!isValidTaskLimit(input.maxTasks)) fieldErrors.maxTasks = "Choose a task limit from 1 to 8.";
  let projectId = input.projectId;
  if (projectId && !findProject(db, ctx.workspaceId, projectId)) fieldErrors.projectId = "That project no longer exists.";
  if (input.objectiveId) {
    const objective = findObjective(db, ctx.workspaceId, input.objectiveId);
    if (!objective) fieldErrors.objectiveId = "That objective no longer exists.";
    else if (projectId && objective.projectId !== projectId)
      fieldErrors.objectiveId = "This objective belongs to a different project.";
    else projectId = objective.projectId;
  }
  if (Object.keys(fieldErrors).length) return { ok: false, reason: "invalid", fieldErrors };

  return transaction((tx) => {
    const now = nowIso();
    const id = repo.insertCoordination(tx, ctx.workspaceId, { ...input, projectId }, `${ctx.actor.type}:${ctx.actor.id}`, now);
    agentsRepo.recordAgentEvent(
      tx,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "coordination", entityId: id, action: "created", summary: `Started coordination “${input.title}”` },
      now,
    );
    return { ok: true, value: { id } };
  });
}

/** Asks the coordinator for a task breakdown. One AI request; the result is only a proposal. */
export async function proposeTasks(ctx: WorkspaceContext, id: string): Promise<{ ok: true; count: number; notes: string[] } | Failure> {
  const denied = guard(ctx);
  if (denied) return denied;
  const db = getDb();
  const coordination = repo.findCoordination(db, ctx.workspaceId, id);
  if (!coordination) return { ok: false, message: "This coordination no longer exists." };
  if (coordination.status !== "draft") return { ok: false, message: "Tasks can only be proposed for a draft coordination." };
  const coordinator = coordination.coordinatorAgentId
    ? agentsRepo.findAgent(db, ctx.workspaceId, coordination.coordinatorAgentId)
    : null;
  if (!coordinator) return { ok: false, message: "This coordination has no coordinator agent any more." };

  const team = agentsRepo
    .listAgents(db, ctx.workspaceId)
    .filter((a) => a.status === "active" && a.role !== "coordinator" && a.role !== "custom");
  const taskLimitText = `${coordination.maxTasks} task${coordination.maxTasks === 1 ? "" : "s"}`;
  const teamText = team.length
    ? team.map((a) => `- ${a.name} (${a.role}): ${a.description || ROLE_DEFINITIONS[a.role].summary}`).join("\n")
    : "(no active specialist agents yet — tasks will wait for one to be assigned)";

  const result = await executeAgent<{ proposal: CoordinationProposal; notes: string[] }>({
    ctx,
    agent: coordinator,
    purpose: "coordination_plan",
    taskId: null,
    coordinationId: id,
    focusProjectId: coordination.projectId,
    // Goal, team and task-limit rules are all required: none may be shortened.
    prompt: [
      requiredPart(
        [
          `Shared goal: ${coordination.goal}`,
          coordination.projectName ? `Project: ${coordination.projectName}` : "",
          coordination.objectiveTitle ? `Objective: ${coordination.objectiveTitle}` : "",
          `\nAvailable specialist agents:\n${teamText}`,
          `\nBreak the goal into at most ${taskLimitText}. Proposals with more tasks are rejected. Each task goes to one specialist role (${SPECIALIST_ROLES.join(", ")}) and must be achievable as a written deliverable.`,
        ]
          .filter(Boolean)
          .join("\n"),
      ),
    ],
    outputInstructions: `Respond with ONLY a JSON object, no prose and no code fences, in exactly this shape:\n${PROPOSAL_JSON_SHAPE}\nThe "tasks" array must contain at most ${taskLimitText}. Dependencies may only reference earlier tasks' refs.`,
    // JSON mode (local provider only) guarantees syntax at most; parseCoordinationProposal still validates every field.
    responseFormat: "json",
    validate: (text) => {
      const parsed = parseCoordinationProposal(text, coordination.maxTasks);
      return parsed.ok ? { ok: true, value: { proposal: parsed.proposal, notes: parsed.notes } } : { ok: false, reason: parsed.reason };
    },
  });

  if (!result.ok) {
    repo.updateCoordination(db, ctx.workspaceId, id, { lastError: result.message }, nowIso());
    return { ok: false, message: result.message };
  }

  // The coordinator (an agent) creates the proposed task records — within the tasks.propose policy.
  const agentCtx: WorkspaceContext = { workspaceId: ctx.workspaceId, actor: { type: "agent", id: coordinator.id } };
  const decision = authorize(agentCtx, "tasks.propose");
  if (!decision.allowed) return { ok: false, message: decision.reason };

  const { proposal, notes } = result.value;
  return transaction((tx) => {
    const current = repo.findCoordination(tx, ctx.workspaceId, id);
    if (!current || current.status !== "draft") return { ok: false, message: "This coordination changed in the meantime." };
    // Second, independent check of the limit just before anything is written.
    if (proposal.tasks.length > current.maxTasks) {
      return { ok: false, message: `The proposal exceeds this coordination's limit of ${current.maxTasks} tasks. Nothing was created.` };
    }
    const now = nowIso();
    const idsByRef = new Map<string, string>();
    for (const item of proposal.tasks) {
      const staffed = agentsRepo.findActiveAgentForRole(tx, ctx.workspaceId, item.role);
      const taskId = tasksRepo.insertTask(
        tx,
        ctx.workspaceId,
        {
          title: item.title,
          description: item.description,
          agentId: staffed?.id ?? null,
          projectId: coordination.projectId,
          objectiveId: coordination.objectiveId,
          priority: item.priority,
          coordinationId: id,
          createdBy: `agent:${coordinator.id}`,
        },
        now,
      );
      for (const ref of item.dependsOn) {
        const dependsOnId = idsByRef.get(ref);
        if (dependsOnId) tasksRepo.addDependency(tx, taskId, dependsOnId);
      }
      idsByRef.set(item.ref, taskId);
    }
    const summary = notes.length ? `${proposal.summary}\n\nNotes: ${notes.join(" ")}` : proposal.summary;
    repo.updateCoordination(tx, ctx.workspaceId, id, { status: "proposed", summary, lastError: null }, now);
    agentsRepo.recordAgentEvent(
      tx,
      ctx.workspaceId,
      agentCtx.actor,
      {
        entityType: "coordination",
        entityId: id,
        action: "proposed",
        summary: `${coordinator.name} proposed ${idsByRef.size} tasks (awaiting approval)`,
      },
      now,
    );
    return { ok: true, count: idsByRef.size, notes };
  });
}

/** Protected: makes the proposed tasks eligible to run. */
export function approveCoordination(ctx: WorkspaceContext, id: string, confirmed: boolean): { ok: true } | Failure {
  const decision = authorize(ctx, "coordination.approve", { confirmed });
  if (!decision.allowed) return { ok: false, message: decision.reason };
  return transaction((db) => {
    const coordination = repo.findCoordination(db, ctx.workspaceId, id);
    if (!coordination) return { ok: false, message: "This coordination no longer exists." };
    if (coordination.status !== "proposed") return { ok: false, message: "Only a proposed plan can be approved." };
    const now = nowIso();
    repo.updateCoordination(db, ctx.workspaceId, id, { status: "active" }, now);
    agentsRepo.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "coordination", entityId: id, action: "approved", summary: `Approved the task plan for “${coordination.title}”` },
      now,
    );
    return { ok: true };
  });
}

/** Rejects a proposal: its tasks are cancelled and the coordination returns to draft. */
export function discardProposal(ctx: WorkspaceContext, id: string): { ok: true } | Failure {
  const denied = guard(ctx);
  if (denied) return denied;
  return transaction((db) => {
    const coordination = repo.findCoordination(db, ctx.workspaceId, id);
    if (!coordination) return { ok: false, message: "This coordination no longer exists." };
    if (coordination.status !== "proposed") return { ok: false, message: "Only a proposed plan can be discarded." };
    const now = nowIso();
    for (const task of tasksRepo.listTasks(db, ctx.workspaceId, { coordinationId: id })) {
      tasksRepo.transitionTask(db, ctx.workspaceId, task.id, ["pending", "queued"], "cancelled", now);
    }
    repo.updateCoordination(db, ctx.workspaceId, id, { status: "draft", summary: null }, now);
    agentsRepo.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "coordination", entityId: id, action: "discarded", summary: `Discarded the proposed plan for “${coordination.title}”` },
      now,
    );
    return { ok: true };
  });
}

export function cancelCoordination(ctx: WorkspaceContext, id: string): { ok: true } | Failure {
  const denied = guard(ctx);
  if (denied) return denied;
  return transaction((db) => {
    const coordination = repo.findCoordination(db, ctx.workspaceId, id);
    if (!coordination) return { ok: false, message: "This coordination no longer exists." };
    if (coordination.status === "completed" || coordination.status === "cancelled") {
      return { ok: false, message: `This coordination is already ${coordination.status}.` };
    }
    const now = nowIso();
    for (const task of tasksRepo.listTasks(db, ctx.workspaceId, { coordinationId: id })) {
      tasksRepo.transitionTask(db, ctx.workspaceId, task.id, ["pending", "queued"], "cancelled", now);
    }
    repo.updateCoordination(db, ctx.workspaceId, id, { status: "cancelled" }, now);
    agentsRepo.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "coordination", entityId: id, action: "cancelled", summary: `Cancelled coordination “${coordination.title}”` },
      now,
    );
    return { ok: true };
  });
}

/** Runs the next bounded batch of ready tasks in an approved coordination. */
export async function runNextBatch(ctx: WorkspaceContext, id: string): Promise<({ ok: true } & BatchOutcome) | Failure> {
  const denied = guard(ctx);
  if (denied) return denied;
  const coordination = repo.findCoordination(getDb(), ctx.workspaceId, id);
  if (!coordination) return { ok: false, message: "This coordination no longer exists." };
  if (coordination.status !== "active") return { ok: false, message: "Approve the plan before running tasks." };
  const outcome = await runReadyTasks(ctx, { coordinationId: id });
  return { ok: true, ...outcome };
}

/**
 * The coordinator consolidates completed work. Incomplete work is listed
 * from the database (not from the model), so it cannot be glossed over.
 */
export async function consolidateReport(ctx: WorkspaceContext, id: string): Promise<{ ok: true; completed: boolean } | Failure> {
  const denied = guard(ctx);
  if (denied) return denied;
  const db = getDb();
  const coordination = repo.findCoordination(db, ctx.workspaceId, id);
  if (!coordination) return { ok: false, message: "This coordination no longer exists." };
  if (coordination.status !== "active") return { ok: false, message: "Reports are available once the plan is approved." };
  const coordinator = coordination.coordinatorAgentId
    ? agentsRepo.findAgent(db, ctx.workspaceId, coordination.coordinatorAgentId)
    : null;
  if (!coordinator) return { ok: false, message: "This coordination has no coordinator agent any more." };

  // Every task appears in the input: completed results (shortened only with a visible marker),
  // then unfinished and cancelled tasks from the task records.
  const input = buildReportInput(tasksRepo.listTasks(db, ctx.workspaceId, { coordinationId: id }));
  if (input.completed.length === 0) return { ok: false, message: "Run at least one task before asking for a report." };
  const incomplete = input.unfinished;

  const result = await executeAgent({
    ctx,
    agent: coordinator,
    purpose: "coordination_report",
    taskId: null,
    coordinationId: id,
    focusProjectId: coordination.projectId,
    // Goal, task-record notes and report rules are required; completed results may shrink, with a marker.
    prompt: [
      requiredPart(`Shared goal: ${coordination.goal}\n\n`),
      ...input.parts,
      requiredPart(
        [
          "",
          "\nWhere a result is marked as shortened or possibly incomplete, say so rather than assuming the missing part.",
          "\nWrite a consolidated report: what was produced, how the pieces fit together, gaps or contradictions between results, what is still missing, and recommended next steps for the person.",
        ].join("\n"),
      ),
    ],
  });
  if (!result.ok) {
    repo.updateCoordination(db, ctx.workspaceId, id, { lastError: result.message }, nowIso());
    return { ok: false, message: result.message };
  }

  const allDone = incomplete.length === 0;
  const recordNotes = [
    allDone ? "" : `Incomplete at the time of this report (from task records): ${incomplete.map((t) => `“${t.title}” (${t.status})`).join(", ")}.`,
    input.cancelled.length ? `Cancelled, not run: ${input.cancelled.map((t) => `“${t.title}”`).join(", ")}.` : "",
  ].filter(Boolean);
  const incompleteNote = recordNotes.length ? `\n\n---\n${recordNotes.join("\n")}` : "";
  return transaction((tx) => {
    const now = nowIso();
    repo.updateCoordination(
      tx,
      ctx.workspaceId,
      id,
      // Any cut falls on the model's text, never on the notes taken from the task records.
      { report: `${result.text.slice(0, Math.max(0, TASK_LIMITS.resultChars - incompleteNote.length))}${incompleteNote}`, lastError: null, ...(allDone ? { status: "completed" as const } : {}) },
      now,
    );
    agentsRepo.recordAgentEvent(
      tx,
      ctx.workspaceId,
      { type: "agent", id: coordinator.id },
      {
        entityType: "coordination",
        entityId: id,
        action: allDone ? "completed" : "reported",
        summary: allDone
          ? `${coordinator.name} delivered the final report for “${coordination.title}”`
          : `${coordinator.name} delivered an interim report (${incomplete.length} task${incomplete.length === 1 ? "" : "s"} incomplete)`,
      },
      now,
    );
    return { ok: true, completed: allDone };
  });
}
