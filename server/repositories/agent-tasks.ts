import "server-only";
import type { DatabaseSync, SQLRow } from "node:sqlite";
import type { AgentRun, AgentTask, RunStatus, TaskInput, TaskPriority, TaskStatus } from "@/lib/domain/agent-tasks";
import type { BudgetRecord } from "@/lib/domain/token-budget";

/* ---------- context-budget diagnostics (shared with messages) ---------- */

export const EMPTY_BUDGET: BudgetRecord = {
  estimatedInputTokens: null,
  contextWindow: null,
  replyTokenLimit: null,
  promptChars: null,
  budgetNotes: null,
  responseTruncated: null,
};

const optionalNumber = (value: SQLRow[string]) => (value == null ? null : Number(value));

/** Reads the v5 budget columns of an agent run or message row. */
export function toBudgetRecord(row: SQLRow): BudgetRecord {
  return {
    estimatedInputTokens: optionalNumber(row.estimated_input_tokens),
    contextWindow: optionalNumber(row.context_window),
    replyTokenLimit: optionalNumber(row.reply_token_limit),
    promptChars: optionalNumber(row.prompt_chars),
    budgetNotes: row.budget_notes == null ? null : String(row.budget_notes),
    responseTruncated: row.response_truncated == null ? null : Number(row.response_truncated) === 1,
  };
}

/** Values for the v5 budget columns, in the order of BUDGET_COLUMNS. */
export const BUDGET_COLUMNS = "estimated_input_tokens, context_window, reply_token_limit, prompt_chars, budget_notes, response_truncated";
export function budgetValues(budget: BudgetRecord = EMPTY_BUDGET): (number | string | null)[] {
  return [
    budget.estimatedInputTokens,
    budget.contextWindow,
    budget.replyTokenLimit,
    budget.promptChars,
    budget.budgetNotes,
    budget.responseTruncated == null ? null : budget.responseTruncated ? 1 : 0,
  ];
}

/* ---------- tasks ---------- */

const TASK_SELECT = `
  SELECT t.*, a.name AS agent_name, p.name AS project_name, o.title AS objective_title,
    (SELECT GROUP_CONCAT(d.depends_on_id) FROM agent_task_dependencies d WHERE d.task_id = t.id) AS depends_on
  FROM agent_tasks t
  LEFT JOIN agents a ON a.id = t.agent_id
  LEFT JOIN projects p ON p.id = t.project_id
  LEFT JOIN objectives o ON o.id = t.objective_id
`;

const nullable = (value: SQLRow[string]) => (value == null ? null : String(value));

function toTask(row: SQLRow): AgentTask {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    title: String(row.title),
    description: String(row.description),
    agentId: nullable(row.agent_id),
    agentName: nullable(row.agent_name),
    projectId: nullable(row.project_id),
    projectName: nullable(row.project_name),
    objectiveId: nullable(row.objective_id),
    objectiveTitle: nullable(row.objective_title),
    coordinationId: nullable(row.coordination_id),
    priority: String(row.priority) as TaskPriority,
    status: String(row.status) as TaskStatus,
    result: nullable(row.result),
    errorCode: nullable(row.error_code),
    errorMessage: nullable(row.error_message),
    attempts: Number(row.attempts ?? 0),
    createdBy: String(row.created_by),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    queuedAt: nullable(row.queued_at),
    startedAt: nullable(row.started_at),
    completedAt: nullable(row.completed_at),
    dependsOn: row.depends_on == null ? [] : String(row.depends_on).split(","),
  };
}

export type TaskFilter = {
  status?: TaskStatus;
  agentId?: string;
  coordinationId?: string;
  /** Exclude tasks that belong to a coordination. */
  standaloneOnly?: boolean;
  limit?: number;
};

export function listTasks(db: DatabaseSync, workspaceId: string, filter: TaskFilter = {}): AgentTask[] {
  const clauses = ["t.workspace_id = ?"];
  const params: string[] = [workspaceId];
  if (filter.status) {
    clauses.push("t.status = ?");
    params.push(filter.status);
  }
  if (filter.agentId) {
    clauses.push("t.agent_id = ?");
    params.push(filter.agentId);
  }
  if (filter.coordinationId) {
    clauses.push("t.coordination_id = ?");
    params.push(filter.coordinationId);
  }
  if (filter.standaloneOnly) clauses.push("t.coordination_id IS NULL");
  return db
    .prepare(`${TASK_SELECT} WHERE ${clauses.join(" AND ")} ORDER BY t.created_at ASC, t.rowid ASC LIMIT ?`)
    .all(...params, filter.limit ?? 500)
    .map(toTask);
}

/**
 * Removes a task that was never worked on (the engine's Undo). Only a pending
 * task with no attempts goes; its dependency links go with it (cascade).
 */
export function deleteUnstartedTask(db: DatabaseSync, workspaceId: string, id: string): boolean {
  const result = db.prepare("DELETE FROM agent_tasks WHERE workspace_id = ? AND id = ? AND status = 'pending' AND attempts = 0").run(workspaceId, id);
  return Number(result.changes) > 0;
}

export function findTask(db: DatabaseSync, workspaceId: string, id: string): AgentTask | null {
  const row = db.prepare(`${TASK_SELECT} WHERE t.workspace_id = ? AND t.id = ?`).get(workspaceId, id);
  return row ? toTask(row) : null;
}

export function countTasksByStatus(db: DatabaseSync, workspaceId: string): Record<TaskStatus, number> {
  const counts: Record<TaskStatus, number> = {
    pending: 0,
    queued: 0,
    running: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
  };
  for (const row of db
    .prepare("SELECT status, COUNT(*) AS n FROM agent_tasks WHERE workspace_id = ? GROUP BY status")
    .all(workspaceId)) {
    counts[String(row.status) as TaskStatus] = Number(row.n);
  }
  return counts;
}

export function insertTask(
  db: DatabaseSync,
  workspaceId: string,
  values: TaskInput & { coordinationId: string | null; createdBy: string },
  now: string,
): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO agent_tasks
       (id, workspace_id, title, description, agent_id, project_id, objective_id, coordination_id,
        priority, status, attempts, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?, ?)`,
  ).run(
    id,
    workspaceId,
    values.title,
    values.description,
    values.agentId,
    values.projectId,
    values.objectiveId,
    values.coordinationId,
    values.priority,
    values.createdBy,
    now,
    now,
  );
  return id;
}

export function addDependency(db: DatabaseSync, taskId: string, dependsOnId: string): void {
  db.prepare("INSERT OR IGNORE INTO agent_task_dependencies (task_id, depends_on_id) VALUES (?, ?)").run(
    taskId,
    dependsOnId,
  );
}

export function assignTask(db: DatabaseSync, workspaceId: string, id: string, agentId: string | null, now: string): void {
  db.prepare("UPDATE agent_tasks SET agent_id = ?, updated_at = ? WHERE workspace_id = ? AND id = ?").run(
    agentId,
    now,
    workspaceId,
    id,
  );
}

/**
 * Moves a task between statuses only if it is currently in one of `from`.
 * Returns false when another request changed it first — the guard against
 * double execution.
 */
export function transitionTask(
  db: DatabaseSync,
  workspaceId: string,
  id: string,
  from: readonly TaskStatus[],
  to: TaskStatus,
  now: string,
  extra: { result?: string | null; errorCode?: string | null; errorMessage?: string | null } = {},
): boolean {
  const timestamps =
    to === "queued"
      ? ", queued_at = @now"
      : to === "running"
        ? ", started_at = @now, attempts = attempts + 1, error_code = NULL, error_message = NULL"
        : to === "completed" || to === "failed" || to === "cancelled"
          ? ", completed_at = @now"
          : ", completed_at = NULL"; // reopened
  const sets = [
    "status = @to",
    "updated_at = @now",
    ...("result" in extra ? ["result = @result"] : []),
    ...("errorCode" in extra ? ["error_code = @errorCode"] : []),
    ...("errorMessage" in extra ? ["error_message = @errorMessage"] : []),
  ].join(", ");
  const placeholders = from.map((_, i) => `@from${i}`).join(", ");
  const sql = `UPDATE agent_tasks SET ${sets}${timestamps}
     WHERE workspace_id = @workspaceId AND id = @id AND status IN (${placeholders})`;
  // node:sqlite supports named parameters via an object.
  const params: Record<string, string | null> = { to, now, workspaceId, id };
  from.forEach((status, i) => (params[`from${i}`] = status));
  if ("result" in extra) params.result = extra.result ?? null;
  if ("errorCode" in extra) params.errorCode = extra.errorCode ?? null;
  if ("errorMessage" in extra) params.errorMessage = extra.errorMessage ?? null;
  const statement = db.prepare(sql) as unknown as { run(params: Record<string, string | null>): { changes: number | bigint } };
  return Number(statement.run(params).changes) > 0;
}

/**
 * Tasks stuck in `running` (e.g. the server stopped mid-run). A task whose
 * run is still marked running is left alone: the task and its run are only
 * ever recovered together, so they cannot disagree. (Call after
 * `failStaleRuns`.)
 */
export function listStaleRunningTasks(db: DatabaseSync, workspaceId: string, olderThanIso: string): string[] {
  return db
    .prepare(
      `SELECT t.id FROM agent_tasks t
        WHERE t.workspace_id = ? AND t.status = 'running' AND t.started_at < ?
          AND NOT EXISTS (SELECT 1 FROM agent_runs r WHERE r.task_id = t.id AND r.status = 'running')`,
    )
    .all(workspaceId, olderThanIso)
    .map((row) => String(row.id));
}

/* ---------- runs ---------- */

const RUN_SELECT = `
  SELECT r.*, a.name AS agent_name, t.title AS task_title
  FROM agent_runs r
  LEFT JOIN agents a ON a.id = r.agent_id
  LEFT JOIN agent_tasks t ON t.id = r.task_id
`;

function toRun(row: SQLRow): AgentRun {
  return {
    id: String(row.id),
    taskId: nullable(row.task_id),
    taskTitle: nullable(row.task_title),
    coordinationId: nullable(row.coordination_id),
    agentId: nullable(row.agent_id),
    agentName: nullable(row.agent_name),
    purpose: String(row.purpose) as AgentRun["purpose"],
    provider: nullable(row.provider),
    model: nullable(row.model),
    status: String(row.status) as RunStatus,
    output: nullable(row.output),
    errorCode: nullable(row.error_code),
    errorMessage: nullable(row.error_message),
    inputTokens: row.input_tokens == null ? null : Number(row.input_tokens),
    outputTokens: row.output_tokens == null ? null : Number(row.output_tokens),
    budget: toBudgetRecord(row),
    triggeredBy: String(row.triggered_by),
    startedAt: String(row.started_at),
    finishedAt: nullable(row.finished_at),
    durationMs: row.duration_ms == null ? null : Number(row.duration_ms),
  };
}

/**
 * Gives back the attempt a run used when the run was refused before anything
 * was sent (context_overflow): no AI work happened, so it must not count.
 */
export function refundAttempt(db: DatabaseSync, workspaceId: string, id: string): void {
  db.prepare("UPDATE agent_tasks SET attempts = MAX(attempts - 1, 0) WHERE workspace_id = ? AND id = ?").run(workspaceId, id);
}

export function listRuns(
  db: DatabaseSync,
  workspaceId: string,
  filter: { taskId?: string; agentId?: string; coordinationId?: string; limit?: number } = {},
): AgentRun[] {
  const clauses = ["r.workspace_id = ?"];
  const params: string[] = [workspaceId];
  if (filter.taskId) {
    clauses.push("r.task_id = ?");
    params.push(filter.taskId);
  }
  if (filter.agentId) {
    clauses.push("r.agent_id = ?");
    params.push(filter.agentId);
  }
  if (filter.coordinationId) {
    clauses.push("(r.coordination_id = ? OR t.coordination_id = ?)");
    params.push(filter.coordinationId, filter.coordinationId);
  }
  return db
    .prepare(`${RUN_SELECT} WHERE ${clauses.join(" AND ")} ORDER BY r.started_at DESC, r.rowid DESC LIMIT ?`)
    .all(...params, filter.limit ?? 50)
    .map(toRun);
}

export function insertRun(
  db: DatabaseSync,
  workspaceId: string,
  values: Pick<AgentRun, "taskId" | "coordinationId" | "agentId" | "purpose" | "provider" | "model" | "triggeredBy"> & { actor?: "owner" | "engine"; policyId?: string | null },
  now: string,
): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO agent_runs
       (id, workspace_id, task_id, coordination_id, agent_id, purpose, provider, model, status, triggered_by, started_at, actor, policy_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'running', ?, ?, ?, ?)`,
  ).run(
    id,
    workspaceId,
    values.taskId,
    values.coordinationId,
    values.agentId,
    values.purpose,
    values.provider,
    values.model,
    values.triggeredBy,
    now,
    values.actor ?? "owner",
    values.policyId ?? null,
  );
  return id;
}

export function finishRun(
  db: DatabaseSync,
  workspaceId: string,
  id: string,
  values: Pick<AgentRun, "status" | "output" | "errorCode" | "errorMessage" | "inputTokens" | "outputTokens"> & {
    model?: string | null;
    /** Context-budget diagnostics; omitted when the run never reached budgeting. */
    budget?: BudgetRecord;
  },
  now: string,
  startedAt: string,
): boolean {
  // Only a run still marked running is finished: one already recovered as interrupted keeps that outcome.
  const result = db.prepare(
    `UPDATE agent_runs SET status = ?, output = ?, error_code = ?, error_message = ?, input_tokens = ?, output_tokens = ?,
       model = COALESCE(?, model), finished_at = ?, duration_ms = ?,
       estimated_input_tokens = ?, context_window = ?, reply_token_limit = ?, prompt_chars = ?, budget_notes = ?, response_truncated = ?
     WHERE workspace_id = ? AND id = ? AND status = 'running'`,
  ).run(
    values.status,
    values.output,
    values.errorCode,
    values.errorMessage,
    values.inputTokens,
    values.outputTokens,
    values.model ?? null,
    now,
    Math.max(0, Date.parse(now) - Date.parse(startedAt)),
    ...budgetValues(values.budget),
    workspaceId,
    id,
  );
  return Number(result.changes) > 0;
}

/**
 * Notes on a run that was already finished (recovered as interrupted) that
 * the provider answered after all. The outcome is not changed; tokens the
 * late answer used are recorded so the daily budget stays accurate.
 */
export function noteLateResult(
  db: DatabaseSync,
  workspaceId: string,
  id: string,
  usage: { inputTokens: number | null; outputTokens: number | null },
): void {
  db.prepare(
    `UPDATE agent_runs SET
       error_message = TRIM(COALESCE(error_message, '') || ' ' || ?),
       input_tokens = COALESCE(input_tokens, ?), output_tokens = COALESCE(output_tokens, ?)
     WHERE workspace_id = ? AND id = ? AND status <> 'running'`,
  ).run(LATE_RESULT_NOTE, usage.inputTokens, usage.outputTokens, workspaceId, id);
}

export const LATE_RESULT_NOTE = "A late result arrived after the run was marked interrupted; it was not applied.";

/**
 * Marks a finished run as failed when its result could not be applied to its
 * task, so run and task never disagree.
 */
export function failFinishedRun(db: DatabaseSync, workspaceId: string, id: string, code: string, message: string): void {
  db.prepare(
    `UPDATE agent_runs SET status = 'failed', error_code = ?, error_message = ?
     WHERE workspace_id = ? AND id = ? AND status = 'succeeded'`,
  ).run(code, message, workspaceId, id);
}

/** Runs left `running` by an interrupted process. */
export function failStaleRuns(db: DatabaseSync, workspaceId: string, olderThanIso: string, now: string): number {
  const result = db
    .prepare(
      `UPDATE agent_runs SET status = 'failed', error_code = 'interrupted',
         error_message = 'The run was interrupted before it finished (for example, the server restarted or the AI provider took longer than allowed).',
         finished_at = ?
       WHERE workspace_id = ? AND status = 'running' AND started_at < ?`,
    )
    .run(now, workspaceId, olderThanIso);
  return Number(result.changes);
}

/** Agent runs started since `sinceIso` (rate limiting). */
export function countRunsSince(db: DatabaseSync, workspaceId: string, sinceIso: string): number {
  const row = db
    .prepare("SELECT COUNT(*) AS n FROM agent_runs WHERE workspace_id = ? AND started_at >= ?")
    .get(workspaceId, sinceIso);
  return Number(row?.n ?? 0);
}

/** Agent runs the engine started (by the owner's rules) since a time: the engine's share of the rate limit. */
export function countEngineAgentRunsSince(db: DatabaseSync, workspaceId: string, sinceIso: string): number {
  const row = db.prepare("SELECT COUNT(*) AS n FROM agent_runs WHERE workspace_id = ? AND actor = 'engine' AND started_at >= ?").get(workspaceId, sinceIso);
  return Number(row?.n ?? 0);
}

/** Tokens the engine's agent runs used since a time: part of the engine's daily share. */
export function sumEngineAgentRunTokensSince(db: DatabaseSync, workspaceId: string, sinceIso: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(COALESCE(input_tokens, 0) + COALESCE(output_tokens, 0)), 0) AS n
       FROM agent_runs WHERE workspace_id = ? AND actor = 'engine' AND started_at >= ?`,
    )
    .get(workspaceId, sinceIso);
  return Number(row?.n ?? 0);
}

/** Tokens consumed by agent runs since `sinceIso` (daily budget). */
export function sumRunTokensSince(db: DatabaseSync, workspaceId: string, sinceIso: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(COALESCE(input_tokens, 0) + COALESCE(output_tokens, 0)), 0) AS n
       FROM agent_runs WHERE workspace_id = ? AND started_at >= ?`,
    )
    .get(workspaceId, sinceIso);
  return Number(row?.n ?? 0);
}
