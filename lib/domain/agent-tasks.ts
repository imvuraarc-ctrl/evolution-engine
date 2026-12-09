import { OBJECTIVE_PRIORITIES, type ObjectivePriority } from "./objectives";
import { isOneOf, readString, type FieldErrors, type FieldSource, type ValidationResult } from "./validation";

/**
 * Agent tasks: units of work assigned to one agent, executed by the agent
 * runtime and tracked with a full execution history.
 *
 * Lifecycle:  pending → queued → running → completed | failed
 *             pending | queued → cancelled
 *             failed → queued (retry, bounded by MAX_ATTEMPTS)
 */

export const TASK_STATUSES = ["pending", "queued", "running", "completed", "failed", "cancelled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const taskStatusLabels: Record<TaskStatus, string> = {
  pending: "Pending",
  queued: "Queued",
  running: "Running",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

export const TASK_PRIORITIES = OBJECTIVE_PRIORITIES;
export type TaskPriority = ObjectivePriority;

export const TASK_LIMITS = {
  title: 160,
  description: 4000,
  resultChars: 40_000,
  /** Times a task may be executed (first run + retries). */
  maxAttempts: 3,
  /** Tasks executed per "run queue" request. */
  runBatch: 3,
  /** A run older than this that never finished is treated as interrupted. */
  staleRunMinutes: 5,
  /** Characters of each dependency's result passed to the next agent. */
  dependencyContextChars: 6000,
} as const;

export const OPEN_TASK_STATUSES: readonly TaskStatus[] = ["pending", "queued", "running"];

export type AgentTask = {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  agentId: string | null;
  agentName: string | null;
  projectId: string | null;
  projectName: string | null;
  objectiveId: string | null;
  objectiveTitle: string | null;
  coordinationId: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  result: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  attempts: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  queuedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  /** Ids of tasks that must complete first. */
  dependsOn: string[];
};

export type RunStatus = "running" | "succeeded" | "failed";

export type AgentRun = {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  coordinationId: string | null;
  agentId: string | null;
  agentName: string | null;
  /** What the run was for. */
  purpose: "task" | "coordination_plan" | "coordination_report";
  provider: string | null;
  model: string | null;
  status: RunStatus;
  output: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  triggeredBy: string;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
};

export type TaskInput = {
  title: string;
  description: string;
  agentId: string | null;
  projectId: string | null;
  objectiveId: string | null;
  priority: TaskPriority;
};

export const TASK_FIELDS = ["title", "description", "agentId", "projectId", "objectiveId", "priority"] as const;
export type TaskField = (typeof TASK_FIELDS)[number];

export function validateTaskInput(source: FieldSource): ValidationResult<TaskInput, TaskField> {
  const title = readString(source, "title");
  const description = readString(source, "description");
  const priority = readString(source, "priority") || "medium";
  const fieldErrors: FieldErrors<TaskField> = {};

  if (!title) fieldErrors.title = "Give the task a title.";
  else if (title.length > TASK_LIMITS.title) fieldErrors.title = `Keep the title under ${TASK_LIMITS.title} characters.`;
  if (!description) fieldErrors.description = "Describe what the agent should produce.";
  else if (description.length > TASK_LIMITS.description)
    fieldErrors.description = `Keep the description under ${TASK_LIMITS.description.toLocaleString("en")} characters.`;
  if (!isOneOf(TASK_PRIORITIES, priority)) fieldErrors.priority = "Choose a priority.";

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return {
    ok: true,
    data: {
      title,
      description,
      agentId: readString(source, "agentId") || null,
      projectId: readString(source, "projectId") || null,
      objectiveId: readString(source, "objectiveId") || null,
      priority: priority as TaskPriority,
    },
  };
}

const PRIORITY_RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/** Queue order: priority first, then oldest first. */
export function compareQueueOrder(a: AgentTask, b: AgentTask): number {
  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.createdAt.localeCompare(b.createdAt);
}

export function canCancel(task: Pick<AgentTask, "status">): boolean {
  return task.status === "pending" || task.status === "queued";
}

export function canRetry(task: Pick<AgentTask, "status" | "attempts">): boolean {
  return task.status === "failed" && task.attempts < TASK_LIMITS.maxAttempts;
}
