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
  /** Characters of completed results passed to the coordinator's report, shared across tasks. */
  reportInputChars: 24_000,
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

/* ---------- handing results to other agents ---------- */

/** Appended to a stored result when the model stopped at its output limit. */
export const INCOMPLETE_RESULT_NOTE = "[The agent reached its output limit; this result may be incomplete.]";

type ResultTask = Pick<AgentTask, "title" | "agentName" | "status" | "result">;

/** A dependency counts only when it completed and actually recorded a result. */
export function hasUsableResult(task: Pick<AgentTask, "status" | "result">): boolean {
  return task.status === "completed" && typeof task.result === "string" && task.result.trim().length > 0;
}

export type HandoffText = { text: string; originalChars: number; includedChars: number; shortened: boolean };

/**
 * Prepares a stored result for another agent's prompt. Never cuts silently:
 * a shortened result ends with a marker giving the original and included
 * character counts, and an upstream "may be incomplete" warning is kept even
 * when it falls in the part that was cut.
 */
export function prepareHandoffText(result: string, maxChars: number): HandoffText {
  const limit = Math.max(0, Math.floor(maxChars));
  const originalChars = result.length;
  if (originalChars <= limit) return { text: result, originalChars, includedChars: originalChars, shortened: false };

  const included = result.slice(0, limit);
  const lines = [
    included,
    "",
    `[Shortened for this handoff: included the first ${limit.toLocaleString("en")} of ${originalChars.toLocaleString("en")} characters. The full result is saved on the task.]`,
  ];
  if (result.includes(INCOMPLETE_RESULT_NOTE) && !included.includes(INCOMPLETE_RESULT_NOTE)) lines.push(INCOMPLETE_RESULT_NOTE);
  return { text: lines.join("\n"), originalChars, includedChars: limit, shortened: true };
}

function resultSection(task: ResultTask, maxChars: number, heading: string): string {
  const body = hasUsableResult(task)
    ? prepareHandoffText(task.result!, maxChars).text
    : `[No usable result: this task is ${task.status}${task.status === "completed" ? " but recorded no result" : ""}.]`;
  return `### ${heading}\n${body}`;
}

/**
 * The results of a task's direct dependencies, in dependency order, for its
 * prompt. Every dependency appears: one without a usable result is named
 * explicitly rather than dropped (readiness normally prevents that case).
 */
export function buildDependencyHandoff(
  dependencies: readonly ResultTask[],
  maxCharsEach: number = TASK_LIMITS.dependencyContextChars,
): string {
  if (dependencies.length === 0) return "";
  const sections = dependencies.map((d) =>
    resultSection(d, maxCharsEach, `Result of “${d.title}” (by ${d.agentName ?? "an agent"})`),
  );
  return `\n\nResults from earlier tasks you depend on (${dependencies.length}):\n\n${sections.join("\n\n")}`;
}

type ReportTask = ResultTask & Pick<AgentTask, "errorMessage">;

export type ReportInput = {
  /** Prompt text listing every task in the coordination by outcome. */
  text: string;
  completed: ReportTask[];
  /** Not completed and not cancelled: pending, queued, running or failed. */
  unfinished: ReportTask[];
  cancelled: ReportTask[];
};

/**
 * The coordinator's report input. Completed results share `totalChars`, each
 * shortened with a visible marker if needed; unfinished and cancelled tasks
 * are listed from the task records, so nothing is left out silently.
 */
export function buildReportInput(tasks: readonly ReportTask[], totalChars: number = TASK_LIMITS.reportInputChars): ReportInput {
  const completed = tasks.filter((t) => t.status === "completed");
  const cancelled = tasks.filter((t) => t.status === "cancelled");
  const unfinished = tasks.filter((t) => t.status !== "completed" && t.status !== "cancelled");
  const perTask = Math.floor(totalChars / Math.max(1, completed.length));

  const parts = [
    `Completed work (${completed.length} task${completed.length === 1 ? "" : "s"}):\n`,
    ...completed.map((t) => resultSection(t, perTask, `${t.title} (by ${t.agentName ?? "an agent"})`)),
  ];
  if (unfinished.length) {
    parts.push(
      `\nUnfinished tasks (from task records):\n${unfinished
        .map((t) => `- ${t.title} [${t.status}]${t.errorMessage ? `: ${t.errorMessage}` : ""}`)
        .join("\n")}`,
    );
  }
  if (cancelled.length) parts.push(`\nCancelled tasks (not run):\n${cancelled.map((t) => `- ${t.title}`).join("\n")}`);
  if (!unfinished.length) parts.push("\nAll tasks that were not cancelled are complete.");
  return { text: parts.join("\n"), completed, unfinished, cancelled };
}
