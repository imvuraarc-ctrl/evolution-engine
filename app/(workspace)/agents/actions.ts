"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { AGENT_FIELDS, AGENT_STATUSES, validateAgentInput, type AgentField } from "@/lib/domain/agents";
import { TASK_FIELDS, validateTaskInput, type TaskField } from "@/lib/domain/agent-tasks";
import {
  COORDINATION_FIELDS,
  validateCoordinationInput,
  type CoordinationField,
} from "@/lib/domain/coordination";
import { echoValues, isOneOf } from "@/lib/domain/validation";
import * as agents from "@/server/services/agents";
import * as tasks from "@/server/services/agent-tasks";
import * as coordination from "@/server/services/coordination";
import { getWorkspaceContext } from "@/server/workspace-context";

/*
 * Server Actions are public endpoints. Every input is validated here, every
 * write goes through a service that enforces permissions server-side, and
 * unexpected errors are logged without leaking details.
 */

const UNEXPECTED = "Something went wrong. Please try again.";

const ok = (message: string, redirectTo?: string): ActionState => ({ status: "success", message, redirectTo, nonce: Date.now() });
const fail = (message: string): ActionState<never> => ({ status: "error", message, nonce: Date.now() });

function refresh() {
  revalidatePath("/", "layout");
}

async function attempt(label: string, work: () => Promise<ActionState> | ActionState): Promise<ActionState> {
  try {
    return await work();
  } catch (error) {
    console.error(`${label} failed`, error);
    return fail(UNEXPECTED);
  }
}

/* ---------------- agents ---------------- */

function agentFormError(formData: FormData, fieldErrors: Partial<Record<AgentField, string>>): ActionState<AgentField> {
  return {
    status: "error",
    message: "Please fix the highlighted fields.",
    fieldErrors,
    values: echoValues(formData, AGENT_FIELDS),
    nonce: Date.now(),
  };
}

export async function createAgentAction(_prev: ActionState<AgentField>, formData: FormData): Promise<ActionState<AgentField>> {
  const parsed = validateAgentInput(formData);
  if (!parsed.ok) return agentFormError(formData, parsed.fieldErrors);
  try {
    const result = agents.createAgent(await getWorkspaceContext(), parsed.data);
    if (!result.ok) {
      if (result.reason === "invalid") return agentFormError(formData, result.fieldErrors);
      return fail(result.reason === "denied" ? result.message : UNEXPECTED);
    }
    refresh();
    return ok(`Agent “${result.value.name}” created.`, `/agents/${result.value.id}`);
  } catch (error) {
    console.error("createAgentAction failed", error);
    return fail(UNEXPECTED);
  }
}

export async function updateAgentAction(
  agentId: string,
  _prev: ActionState<AgentField>,
  formData: FormData,
): Promise<ActionState<AgentField>> {
  const parsed = validateAgentInput(formData);
  if (!parsed.ok) return agentFormError(formData, parsed.fieldErrors);
  try {
    const result = agents.updateAgent(await getWorkspaceContext(), String(agentId), parsed.data);
    if (!result.ok) {
      if (result.reason === "invalid") return agentFormError(formData, result.fieldErrors);
      return fail(result.reason === "denied" ? result.message : "This agent no longer exists.");
    }
    refresh();
    return ok("Agent configuration saved.", `/agents/${agentId}`);
  } catch (error) {
    console.error("updateAgentAction failed", error);
    return fail(UNEXPECTED);
  }
}

export async function setAgentStatusAction(agentId: string, status: string): Promise<ActionState> {
  if (!isOneOf(AGENT_STATUSES, String(status))) return fail("Unknown status.");
  return attempt("setAgentStatusAction", async () => {
    const result = agents.setAgentStatus(await getWorkspaceContext(), String(agentId), status as (typeof AGENT_STATUSES)[number]);
    if (!result.ok) return fail(result.reason === "denied" ? result.message : "This agent no longer exists.");
    refresh();
    const verb = { active: "activated", inactive: "deactivated", archived: "archived" }[result.value.status];
    return ok(`“${result.value.name}” ${verb}.`);
  });
}

export async function installStarterTeamAction(): Promise<ActionState> {
  return attempt("installStarterTeamAction", async () => {
    const result = agents.installStarterTeam(await getWorkspaceContext());
    if (!result.ok) return fail(result.message);
    refresh();
    return result.created.length
      ? ok(`Created ${result.created.length} agents: ${result.created.join(", ")}.`)
      : ok("Every role already has an agent.");
  });
}

/* ---------------- tasks ---------------- */

export async function createTaskAction(_prev: ActionState<TaskField>, formData: FormData): Promise<ActionState<TaskField>> {
  const parsed = validateTaskInput(formData);
  const invalid = (fieldErrors: Partial<Record<TaskField, string>>): ActionState<TaskField> => ({
    status: "error",
    message: "Please fix the highlighted fields.",
    fieldErrors,
    values: echoValues(formData, TASK_FIELDS),
    nonce: Date.now(),
  });
  if (!parsed.ok) return invalid(parsed.fieldErrors);
  try {
    const result = tasks.createTask(await getWorkspaceContext(), parsed.data);
    if (!result.ok) {
      if (result.reason === "invalid") return invalid(result.fieldErrors);
      return fail(result.reason === "denied" ? result.message : UNEXPECTED);
    }
    refresh();
    return ok("Task created.", `/agents/tasks/${result.value.id}`);
  } catch (error) {
    console.error("createTaskAction failed", error);
    return fail(UNEXPECTED);
  }
}

export async function assignTaskAction(taskId: string, formData: FormData): Promise<ActionState> {
  const agentId = formData.get("agentId");
  return attempt("assignTaskAction", async () => {
    const result = tasks.assignTask(await getWorkspaceContext(), String(taskId), typeof agentId === "string" && agentId ? agentId : null);
    if (!result.ok) return fail(result.message);
    refresh();
    return ok("Assignment saved.");
  });
}

export async function queueTaskAction(taskId: string): Promise<ActionState> {
  return attempt("queueTaskAction", async () => {
    const result = tasks.queueTask(await getWorkspaceContext(), String(taskId));
    if (!result.ok) return fail(result.message);
    refresh();
    return ok("Task queued.");
  });
}

export async function cancelTaskAction(taskId: string): Promise<ActionState> {
  return attempt("cancelTaskAction", async () => {
    const result = tasks.cancelTask(await getWorkspaceContext(), String(taskId));
    if (!result.ok) return fail(result.message);
    refresh();
    return ok("Task cancelled.");
  });
}

export async function markTaskDoneAction(taskId: string): Promise<ActionState> {
  return attempt("markTaskDoneAction", async () => {
    const result = tasks.markTaskDone(await getWorkspaceContext(), String(taskId));
    if (!result.ok) return fail(result.message);
    refresh();
    return ok("Marked as done.");
  });
}

export async function reopenTaskAction(taskId: string): Promise<ActionState> {
  return attempt("reopenTaskAction", async () => {
    const result = tasks.reopenTask(await getWorkspaceContext(), String(taskId));
    if (!result.ok) return fail(result.message);
    refresh();
    return ok("Task reopened.");
  });
}

export async function retryTaskAction(taskId: string): Promise<ActionState> {
  return attempt("retryTaskAction", async () => {
    const result = tasks.retryTask(await getWorkspaceContext(), String(taskId));
    if (!result.ok) return fail(result.message);
    refresh();
    return ok("Task queued for another attempt.");
  });
}

export async function runTaskAction(taskId: string): Promise<ActionState> {
  return attempt("runTaskAction", async () => {
    const result = await tasks.runTask(await getWorkspaceContext(), String(taskId));
    refresh();
    if (!result.ok) return fail(result.message);
    return result.status === "completed" ? ok(result.message) : fail(`The run failed: ${result.message}`);
  });
}

function batchMessage(outcome: tasks.BatchOutcome): ActionState {
  const ran = outcome.completed + outcome.failed;
  if (ran === 0) return fail(outcome.stoppedReason ?? outcome.messages[0] ?? "No tasks were run.");
  const summary = `Ran ${ran} task${ran === 1 ? "" : "s"}: ${outcome.completed} completed, ${outcome.failed} failed.`;
  const extra = outcome.stoppedReason ? ` Stopped early: ${outcome.stoppedReason}` : "";
  return outcome.failed ? fail(`${summary}${extra}`) : ok(`${summary}${extra}`);
}

export async function runQueueAction(): Promise<ActionState> {
  return attempt("runQueueAction", async () => {
    const outcome = await tasks.runReadyTasks(await getWorkspaceContext(), { queuedOnly: true });
    refresh();
    return batchMessage(outcome);
  });
}

/* ---------------- coordination ---------------- */

export async function createCoordinationAction(
  _prev: ActionState<CoordinationField>,
  formData: FormData,
): Promise<ActionState<CoordinationField>> {
  const parsed = validateCoordinationInput(formData);
  const invalid = (fieldErrors: Partial<Record<CoordinationField, string>>): ActionState<CoordinationField> => ({
    status: "error",
    message: "Please fix the highlighted fields.",
    fieldErrors,
    values: echoValues(formData, COORDINATION_FIELDS),
    nonce: Date.now(),
  });
  if (!parsed.ok) return invalid(parsed.fieldErrors);
  try {
    const result = coordination.createCoordination(await getWorkspaceContext(), parsed.data);
    if (!result.ok) {
      if (result.reason === "invalid") return invalid(result.fieldErrors);
      return fail(result.reason === "denied" ? result.message : UNEXPECTED);
    }
    refresh();
    return ok("Coordination created.", `/agents/coordination/${result.value.id}`);
  } catch (error) {
    console.error("createCoordinationAction failed", error);
    return fail(UNEXPECTED);
  }
}

export async function proposeTasksAction(coordinationId: string): Promise<ActionState> {
  return attempt("proposeTasksAction", async () => {
    const result = await coordination.proposeTasks(await getWorkspaceContext(), String(coordinationId));
    refresh();
    if (!result.ok) return fail(result.message);
    return ok(`The coordinator proposed ${result.count} task${result.count === 1 ? "" : "s"}. Review and approve them.`);
  });
}

/** Protected: only reachable from the confirmation dialog, which is the person's explicit approval. */
export async function approveCoordinationAction(coordinationId: string): Promise<ActionState> {
  return attempt("approveCoordinationAction", async () => {
    const result = coordination.approveCoordination(await getWorkspaceContext(), String(coordinationId), true);
    if (!result.ok) return fail(result.message);
    refresh();
    return ok("Plan approved. Tasks can now run.");
  });
}

export async function discardProposalAction(coordinationId: string): Promise<ActionState> {
  return attempt("discardProposalAction", async () => {
    const result = coordination.discardProposal(await getWorkspaceContext(), String(coordinationId));
    if (!result.ok) return fail(result.message);
    refresh();
    return ok("Proposal discarded.");
  });
}

export async function cancelCoordinationAction(coordinationId: string): Promise<ActionState> {
  return attempt("cancelCoordinationAction", async () => {
    const result = coordination.cancelCoordination(await getWorkspaceContext(), String(coordinationId));
    if (!result.ok) return fail(result.message);
    refresh();
    return ok("Coordination cancelled.");
  });
}

export async function runCoordinationBatchAction(coordinationId: string): Promise<ActionState> {
  return attempt("runCoordinationBatchAction", async () => {
    const result = await coordination.runNextBatch(await getWorkspaceContext(), String(coordinationId));
    refresh();
    if (!result.ok) return fail(result.message);
    return batchMessage(result);
  });
}

export async function consolidateReportAction(coordinationId: string): Promise<ActionState> {
  return attempt("consolidateReportAction", async () => {
    const result = await coordination.consolidateReport(await getWorkspaceContext(), String(coordinationId));
    refresh();
    if (!result.ok) return fail(result.message);
    return ok(result.completed ? "Final report ready. Coordination completed." : "Interim report ready.");
  });
}
