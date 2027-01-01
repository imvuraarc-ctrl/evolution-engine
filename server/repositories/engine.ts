import "server-only";
import type { DatabaseSync, SQLRow } from "node:sqlite";
import type { Confidence, EngineSettings, Frequency, SourceKind, SourceRef } from "@/lib/domain/engine";

/** SQL for the engine's voice (migration v6). Every query is scoped by workspace. */

const json = <T>(value: unknown, fallback: T): T => {
  try {
    return value == null ? fallback : (JSON.parse(String(value)) as T);
  } catch {
    return fallback;
  }
};

// ---------------------------------------------------------------- runs

export type EngineRunTrigger = "check_in" | "reaction" | "manual" | "policy";

/**
 * Claims a slot (one check-in, one reaction, one manual run). The unique
 * index on (workspace, slot) makes a second claim fail, so nothing runs twice,
 * across restarts and simultaneous ticks alike. Returns the run id, or null.
 */
export function claimRun(
  db: DatabaseSync,
  workspaceId: string,
  run: { trigger: EngineRunTrigger; slot: string; postId: string | null; provider: string | null; model: string | null },
  now: string,
): string | null {
  const id = crypto.randomUUID();
  const result = db
    .prepare(
      `INSERT OR IGNORE INTO engine_runs (id, workspace_id, trigger, slot, post_id, provider, model, status, started_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'running', ?)`,
    )
    .run(id, workspaceId, run.trigger, run.slot, run.postId, run.provider, run.model, now);
  return Number(result.changes) === 1 ? id : null;
}

export function finishRun(
  db: DatabaseSync,
  id: string,
  outcome: {
    status: "succeeded" | "failed" | "skipped";
    output?: string | null;
    errorCode?: string | null;
    errorMessage?: string | null;
    inputTokens?: number | null;
    outputTokens?: number | null;
  },
  now: string,
): void {
  db.prepare(
    `UPDATE engine_runs SET status = ?, output = ?, error_code = ?, error_message = ?, input_tokens = ?, output_tokens = ?,
       finished_at = ?, duration_ms = CAST((julianday(?) - julianday(started_at)) * 86400000 AS INTEGER)
     WHERE id = ? AND status = 'running'`,
  ).run(
    outcome.status,
    outcome.output ?? null,
    outcome.errorCode ?? null,
    outcome.errorMessage ?? null,
    outcome.inputTokens ?? null,
    outcome.outputTokens ?? null,
    now,
    now,
    id,
  );
}

/** Runs left "running" by a server that stopped mid-request are closed as failed (their slot stays used). */
export function failStaleRuns(db: DatabaseSync, workspaceId: string, beforeIso: string, now: string): number {
  const result = db
    .prepare(
      `UPDATE engine_runs SET status = 'failed', error_code = 'interrupted', error_message = 'The app stopped before this finished.', finished_at = ?
       WHERE workspace_id = ? AND status = 'running' AND started_at < ?`,
    )
    .run(now, workspaceId, beforeIso);
  return Number(result.changes);
}

/** Engine runs that reached the model (or are running), excluding the run that is asking. */
/**
 * The engine's own model requests. A rule's run is bookkeeping (its agent runs are the requests, counted
 * from agent_runs), so it never counts here. A reaction to a post is two requests (it reads, then writes).
 */
export function countEngineRequestsSince(db: DatabaseSync, workspaceId: string, sinceIso: string, excludeRunId = ""): number {
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN post_id IS NULL THEN 1 ELSE 2 END), 0) AS n FROM engine_runs WHERE workspace_id = ? AND started_at >= ? AND id <> ? AND trigger <> 'policy'
         AND (status = 'running' OR COALESCE(input_tokens, 0) + COALESCE(output_tokens, 0) > 0 OR error_code IN ('invalid_output'))`,
    )
    .get(workspaceId, sinceIso, excludeRunId);
  return Number(row?.n ?? 0);
}

export type LastLook = { at: string; trigger: EngineRunTrigger; status: string; code?: string | null; message: string | null; cards: number; actions: number };

/** The engine's latest finished look (not a rule run), with what it produced. */
export function lastLook(db: DatabaseSync, workspaceId: string): LastLook | null {
  const row = db
    .prepare(
      `SELECT r.trigger, r.status, r.error_code, r.error_message, COALESCE(r.finished_at, r.started_at) AS at,
              (SELECT COUNT(*) FROM suggestions s WHERE s.run_id = r.id) AS cards,
              (SELECT COUNT(*) FROM engine_actions a WHERE a.run_id = r.id) AS actions
         FROM engine_runs r
        WHERE r.workspace_id = ? AND r.trigger <> 'policy' AND r.status <> 'running'
        ORDER BY COALESCE(r.finished_at, r.started_at) DESC LIMIT 1`,
    )
    .get(workspaceId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    at: String(row.at),
    trigger: String(row.trigger) as EngineRunTrigger,
    status: String(row.status),
    code: row.error_code == null ? null : String(row.error_code),
    message: row.error_message == null ? null : String(row.error_message),
    cards: Number(row.cards),
    actions: Number(row.actions),
  };
}

export function sumEngineRunTokensSince(db: DatabaseSync, workspaceId: string, sinceIso: string): number {
  const row = db
    .prepare(`SELECT COALESCE(SUM(COALESCE(input_tokens,0) + COALESCE(output_tokens,0)),0) AS n FROM engine_runs WHERE workspace_id = ? AND started_at >= ?`)
    .get(workspaceId, sinceIso);
  return Number(row?.n ?? 0);
}

export type EngineRunRow = { id: string; trigger: EngineRunTrigger; slot: string; status: string; startedAt: string; errorMessage: string | null };

export function latestRuns(db: DatabaseSync, workspaceId: string, limit: number): EngineRunRow[] {
  return db
    .prepare(`SELECT id, trigger, slot, status, started_at, error_message FROM engine_runs WHERE workspace_id = ? ORDER BY started_at DESC LIMIT ?`)
    .all(workspaceId, limit)
    .map((r) => ({
      id: String(r.id),
      trigger: String(r.trigger) as EngineRunTrigger,
      slot: String(r.slot),
      status: String(r.status),
      startedAt: String(r.started_at),
      errorMessage: r.error_message == null ? null : String(r.error_message),
    }));
}

export function hasRunForSlot(db: DatabaseSync, workspaceId: string, slot: string): boolean {
  return Boolean(db.prepare(`SELECT 1 FROM engine_runs WHERE workspace_id = ? AND slot = ?`).get(workspaceId, slot));
}

// ---------------------------------------------------------------- suggestions

export type SuggestionStatus = "shown" | "done" | "snoozed" | "dismissed" | "expired";

export type Suggestion = {
  id: string;
  runId: string | null;
  body: string;
  actionKind: "task" | "objective" | "plan" | "none";
  /** The action to take on "Do it", and/or the card's method ("posts you can use", not shown yet). */
  actionPayload: { title: string; description: string; projectId: string | null; method?: string } | { method: string } | null;
  confidence: Confidence;
  status: SuggestionStatus;
  snoozedUntil: string | null;
  createdAt: string;
  sources: SourceRef[];
};

export function insertSuggestion(
  db: DatabaseSync,
  workspaceId: string,
  s: Omit<Suggestion, "id" | "status" | "snoozedUntil" | "createdAt">,
  now: string,
): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO suggestions (id, workspace_id, run_id, body, action_kind, action_payload, confidence, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'shown', ?)`,
  ).run(id, workspaceId, s.runId, s.body, s.actionKind, s.actionPayload ? JSON.stringify(s.actionPayload) : null, s.confidence, now);
  const add = db.prepare(`INSERT OR IGNORE INTO suggestion_sources (suggestion_id, source_kind, source_id) VALUES (?, ?, ?)`);
  for (const source of s.sources) add.run(id, source.kind, source.id);
  return id;
}

function sourcesFor(db: DatabaseSync, ids: string[]): Map<string, SourceRef[]> {
  const map = new Map<string, SourceRef[]>();
  if (ids.length === 0) return map;
  for (const r of db.prepare(`SELECT * FROM suggestion_sources WHERE suggestion_id IN (${ids.map(() => "?").join(",")})`).all(...ids)) {
    const list = map.get(String(r.suggestion_id)) ?? [];
    list.push({ kind: String(r.source_kind) as SourceKind, id: String(r.source_id) });
    map.set(String(r.suggestion_id), list);
  }
  return map;
}

function toSuggestion(row: SQLRow, sources: SourceRef[]): Suggestion {
  return {
    id: String(row.id),
    runId: row.run_id == null ? null : String(row.run_id),
    body: String(row.body),
    actionKind: String(row.action_kind) as Suggestion["actionKind"],
    actionPayload: json(row.action_payload, null),
    confidence: String(row.confidence) as Confidence,
    status: String(row.status) as SuggestionStatus,
    snoozedUntil: row.snoozed_until == null ? null : String(row.snoozed_until),
    createdAt: String(row.created_at),
    sources,
  };
}

/** Cards to show: shown, plus snoozed ones whose time has come. */
export function listVisibleSuggestions(db: DatabaseSync, workspaceId: string, sinceIso: string, nowIso: string): Suggestion[] {
  const rows = db
    .prepare(
      `SELECT * FROM suggestions WHERE workspace_id = ? AND created_at >= ?
         AND (status = 'shown' OR (status = 'snoozed' AND snoozed_until <= ?)) ORDER BY created_at DESC`,
    )
    .all(workspaceId, sinceIso, nowIso);
  const sources = sourcesFor(db, rows.map((r) => String(r.id)));
  return rows.map((r) => toSuggestion(r, sources.get(String(r.id)) ?? []));
}

export function findSuggestion(db: DatabaseSync, workspaceId: string, id: string): Suggestion | null {
  const row = db.prepare(`SELECT * FROM suggestions WHERE workspace_id = ? AND id = ?`).get(workspaceId, id);
  return row ? toSuggestion(row, sourcesFor(db, [id]).get(id) ?? []) : null;
}

export function setSuggestionStatus(db: DatabaseSync, workspaceId: string, id: string, status: SuggestionStatus, snoozedUntil: string | null = null): boolean {
  const result = db
    .prepare(`UPDATE suggestions SET status = ?, snoozed_until = ? WHERE workspace_id = ? AND id = ?`)
    .run(status, snoozedUntil, workspaceId, id);
  return Number(result.changes) > 0;
}

export function insertFeedback(
  db: DatabaseSync,
  suggestionId: string,
  verdict: "done" | "not_now" | "not_helpful",
  reason: "wrong" | "timing" | "too_personal" | null,
  now: string,
): void {
  db.prepare(`INSERT INTO suggestion_feedback (id, suggestion_id, verdict, reason, created_at) VALUES (?, ?, ?, ?, ?)`).run(
    crypto.randomUUID(),
    suggestionId,
    verdict,
    reason,
    now,
  );
}

export function setLatestFeedbackReason(db: DatabaseSync, suggestionId: string, reason: "wrong" | "timing" | "too_personal" | null): void {
  db.prepare(
    `UPDATE suggestion_feedback SET reason = ? WHERE id = (SELECT id FROM suggestion_feedback WHERE suggestion_id = ? AND verdict = 'not_helpful' ORDER BY created_at DESC LIMIT 1)`,
  ).run(reason, suggestionId);
}

export function deleteLatestFeedback(db: DatabaseSync, suggestionId: string): void {
  db.prepare(`DELETE FROM suggestion_feedback WHERE id = (SELECT id FROM suggestion_feedback WHERE suggestion_id = ? ORDER BY created_at DESC LIMIT 1)`).run(suggestionId);
}

export type FeedbackRow = { id: string; verdict: "done" | "not_now" | "not_helpful"; reason: "wrong" | "timing" | "too_personal" | null; body: string; title: string | null; sources: SourceRef[]; createdAt: string };

export function recentFeedback(db: DatabaseSync, workspaceId: string, limit: number): FeedbackRow[] {
  const rows = db
    .prepare(
      `SELECT f.id, f.verdict, f.reason, f.created_at, f.suggestion_id, s.body, s.action_payload FROM suggestion_feedback f JOIN suggestions s ON s.id = f.suggestion_id
        WHERE s.workspace_id = ? ORDER BY f.created_at DESC LIMIT ?`,
    )
    .all(workspaceId, limit);
  const sources = sourcesFor(db, [...new Set(rows.map((r) => String(r.suggestion_id)))]);
  return rows.map((r) => ({
    id: String(r.id),
    verdict: String(r.verdict) as FeedbackRow["verdict"],
    reason: r.reason == null ? null : (String(r.reason) as FeedbackRow["reason"]),
    body: String(r.body),
    title: json<{ title?: string } | null>(r.action_payload, null)?.title ?? null,
    sources: sources.get(String(r.suggestion_id)) ?? [],
    createdAt: String(r.created_at),
  }));
}

export function deleteFeedback(db: DatabaseSync, workspaceId: string, id: string): boolean {
  const result = db
    .prepare(`DELETE FROM suggestion_feedback WHERE id = ? AND suggestion_id IN (SELECT id FROM suggestions WHERE workspace_id = ?)`)
    .run(id, workspaceId);
  return Number(result.changes) > 0;
}

export function deleteAllFeedback(db: DatabaseSync, workspaceId: string): void {
  db.prepare(`DELETE FROM suggestion_feedback WHERE suggestion_id IN (SELECT id FROM suggestions WHERE workspace_id = ?)`).run(workspaceId);
}

// ---------------------------------------------------------------- insights

export type Insight = { id: string; statement: string; sourceKind: string; confidence: Confidence; origin: "inferred" | "edited" | "stated"; updatedAt: string };

export function listInsights(db: DatabaseSync, workspaceId: string): Insight[] {
  return db
    .prepare(`SELECT * FROM engine_insights WHERE workspace_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC`)
    .all(workspaceId)
    .map((r) => ({
      id: String(r.id),
      statement: String(r.statement),
      sourceKind: String(r.source_kind),
      confidence: String(r.confidence) as Confidence,
      origin: String(r.origin) as Insight["origin"],
      updatedAt: String(r.updated_at),
    }));
}

export function insertInsight(
  db: DatabaseSync,
  workspaceId: string,
  i: { statement: string; sourceKind: string; confidence: Confidence; origin: Insight["origin"] },
  now: string,
): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO engine_insights (id, workspace_id, statement, source_kind, confidence, origin, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, workspaceId, i.statement, i.sourceKind, i.confidence, i.origin, now, now);
  return id;
}

export function updateInsight(db: DatabaseSync, workspaceId: string, id: string, statement: string, now: string): boolean {
  const result = db
    .prepare(`UPDATE engine_insights SET statement = ?, origin = 'edited', updated_at = ? WHERE workspace_id = ? AND id = ? AND deleted_at IS NULL`)
    .run(statement, now, workspaceId, id);
  return Number(result.changes) > 0;
}

/** A deleted insight is purged, not kept. */
export function deleteInsight(db: DatabaseSync, workspaceId: string, id: string): boolean {
  return Number(db.prepare(`DELETE FROM engine_insights WHERE workspace_id = ? AND id = ?`).run(workspaceId, id).changes) > 0;
}

export function deleteAllInsights(db: DatabaseSync, workspaceId: string): void {
  db.prepare(`DELETE FROM engine_insights WHERE workspace_id = ?`).run(workspaceId);
}

// ---------------------------------------------------------------- actions

/** What the engine created, kept so Redo can create it again. */
export type CreatedItem = { kind: "create_task" | "create_objective"; title: string; description: string; projectId: string | null };

/**
 * How to undo an engine action. `method`: the card's method, kept with the action (not shown yet).
 * `chosen`: the owner asked for it with "Do it". `forgotten`: the owner deleted what the engine learned from it.
 */
export type UndoPlan = ({ type: "delete_task"; taskId: string; item: CreatedItem } | { type: "delete_objective"; objectiveId: string; item: CreatedItem }) & { method?: string; chosen?: boolean; forgotten?: boolean } | null;

export type EngineAction = {
  id: string;
  tier: "autonomous" | "policy";
  policyId: string | null;
  policyDescription: string | null;
  kind: string;
  summary: string;
  reason: string;
  sources: SourceRef[];
  undo: UndoPlan;
  undoneAt: string | null;
  runId: string | null;
  createdAt: string;
};

export function insertAction(db: DatabaseSync, workspaceId: string, a: Omit<EngineAction, "id" | "undoneAt" | "createdAt" | "policyDescription">, now: string): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO engine_actions (id, workspace_id, tier, policy_id, kind, summary, reason, sources, undo, run_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, workspaceId, a.tier, a.policyId, a.kind, a.summary, a.reason, JSON.stringify(a.sources), a.undo ? JSON.stringify(a.undo) : null, a.runId, now);
  return id;
}

function toAction(r: SQLRow): EngineAction {
  return {
    id: String(r.id),
    tier: String(r.tier) as EngineAction["tier"],
    policyId: r.policy_id == null ? null : String(r.policy_id),
    policyDescription: r.policy_description == null ? null : String(r.policy_description),
    kind: String(r.kind),
    summary: String(r.summary),
    reason: String(r.reason),
    sources: json(r.sources, []),
    undo: json(r.undo, null),
    undoneAt: r.undone_at == null ? null : String(r.undone_at),
    runId: r.run_id == null ? null : String(r.run_id),
    createdAt: String(r.created_at),
  };
}

const ACTION_SELECT = `SELECT a.*, p.description AS policy_description FROM engine_actions a LEFT JOIN engine_policies p ON p.id = a.policy_id`;

export function listActionsSince(db: DatabaseSync, workspaceId: string, sinceIso: string, limit = 50): EngineAction[] {
  return db.prepare(`${ACTION_SELECT} WHERE a.workspace_id = ? AND a.created_at >= ? ORDER BY a.created_at DESC LIMIT ?`).all(workspaceId, sinceIso, limit).map(toAction);
}

export function findAction(db: DatabaseSync, workspaceId: string, id: string): EngineAction | null {
  const row = db.prepare(`${ACTION_SELECT} WHERE a.workspace_id = ? AND a.id = ?`).get(workspaceId, id);
  return row ? toAction(row) : null;
}

export function setActionUndone(db: DatabaseSync, workspaceId: string, id: string, undoneAt: string | null): boolean {
  return Number(db.prepare(`UPDATE engine_actions SET undone_at = ? WHERE workspace_id = ? AND id = ?`).run(undoneAt, workspaceId, id).changes) > 0;
}

export function setActionUndo(db: DatabaseSync, workspaceId: string, id: string, undo: UndoPlan): void {
  db.prepare(`UPDATE engine_actions SET undo = ? WHERE workspace_id = ? AND id = ?`).run(undo ? JSON.stringify(undo) : null, workspaceId, id);
}

export function countPolicyActionsSince(db: DatabaseSync, workspaceId: string, policyId: string, sinceIso: string): number {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM engine_actions WHERE workspace_id = ? AND policy_id = ? AND created_at >= ?`).get(workspaceId, policyId, sinceIso);
  return Number(row?.n ?? 0);
}

// ---------------------------------------------------------------- policies

export type EnginePolicy = {
  id: string;
  description: string;
  actionKind: string;
  parameters: Record<string, unknown>;
  schedule: string;
  dailyLimit: number;
  enabled: boolean;
  createdAt: string;
};

function toPolicy(r: SQLRow): EnginePolicy {
  return {
    id: String(r.id),
    description: String(r.description),
    actionKind: String(r.action_kind),
    parameters: json(r.parameters, {}),
    schedule: String(r.schedule),
    dailyLimit: Number(r.daily_limit),
    enabled: Number(r.enabled) === 1,
    createdAt: String(r.created_at),
  };
}

export function listPolicies(db: DatabaseSync, workspaceId: string): EnginePolicy[] {
  return db.prepare(`SELECT * FROM engine_policies WHERE workspace_id = ? ORDER BY created_at`).all(workspaceId).map(toPolicy);
}

export function findPolicy(db: DatabaseSync, workspaceId: string, id: string): EnginePolicy | null {
  const row = db.prepare(`SELECT * FROM engine_policies WHERE workspace_id = ? AND id = ?`).get(workspaceId, id);
  return row ? toPolicy(row) : null;
}

export function insertPolicy(db: DatabaseSync, workspaceId: string, p: Omit<EnginePolicy, "id" | "createdAt" | "enabled">, now: string): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO engine_policies (id, workspace_id, description, action_kind, parameters, schedule, daily_limit, enabled, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  ).run(id, workspaceId, p.description, p.actionKind, JSON.stringify(p.parameters), p.schedule, p.dailyLimit, now, now);
  return id;
}

export function setPolicyEnabled(db: DatabaseSync, workspaceId: string, id: string, enabled: boolean, now: string): boolean {
  return Number(db.prepare(`UPDATE engine_policies SET enabled = ?, updated_at = ? WHERE workspace_id = ? AND id = ?`).run(enabled ? 1 : 0, now, workspaceId, id).changes) > 0;
}

export function deletePolicy(db: DatabaseSync, workspaceId: string, id: string): boolean {
  return Number(db.prepare(`DELETE FROM engine_policies WHERE workspace_id = ? AND id = ?`).run(workspaceId, id).changes) > 0;
}

// ---------------------------------------------------------------- approvals

export type ApprovalStatus = "pending" | "approved" | "declined" | "expired";

export type ApprovalRequest = {
  id: string;
  actionId: string;
  payload: Record<string, unknown>;
  summary: string;
  leavesMachine: boolean;
  reason: string;
  sources: SourceRef[];
  status: ApprovalStatus;
  outcome: string | null;
  decidedAt: string | null;
  createdAt: string;
};

function toApproval(r: SQLRow): ApprovalRequest {
  return {
    id: String(r.id),
    actionId: String(r.action_id),
    payload: json(r.payload, {}),
    summary: String(r.summary),
    leavesMachine: Number(r.leaves_machine) === 1,
    reason: String(r.reason),
    sources: json(r.sources, []),
    status: String(r.status) as ApprovalStatus,
    outcome: r.outcome == null ? null : String(r.outcome),
    decidedAt: r.decided_at == null ? null : String(r.decided_at),
    createdAt: String(r.created_at),
  };
}

export function insertApproval(
  db: DatabaseSync,
  workspaceId: string,
  a: Pick<ApprovalRequest, "actionId" | "payload" | "summary" | "leavesMachine" | "reason" | "sources">,
  now: string,
): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO approval_requests (id, workspace_id, action_id, payload, summary, leaves_machine, reason, sources, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
  ).run(id, workspaceId, a.actionId, JSON.stringify(a.payload), a.summary, a.leavesMachine ? 1 : 0, a.reason, JSON.stringify(a.sources), now);
  return id;
}

export function listApprovals(db: DatabaseSync, workspaceId: string, sinceIso: string): ApprovalRequest[] {
  return db
    .prepare(`SELECT * FROM approval_requests WHERE workspace_id = ? AND (status = 'pending' OR created_at >= ?) ORDER BY created_at DESC`)
    .all(workspaceId, sinceIso)
    .map(toApproval);
}

export function findApproval(db: DatabaseSync, workspaceId: string, id: string): ApprovalRequest | null {
  const row = db.prepare(`SELECT * FROM approval_requests WHERE workspace_id = ? AND id = ?`).get(workspaceId, id);
  return row ? toApproval(row) : null;
}

/** Decides a pending request exactly once. Returns false when it was already decided. */
export function decideApproval(db: DatabaseSync, workspaceId: string, id: string, status: "approved" | "declined", now: string): boolean {
  const result = db
    .prepare(`UPDATE approval_requests SET status = ?, decided_at = ? WHERE workspace_id = ? AND id = ? AND status = 'pending'`)
    .run(status, now, workspaceId, id);
  return Number(result.changes) === 1;
}

export function setApprovalOutcome(db: DatabaseSync, workspaceId: string, id: string, outcome: string): void {
  db.prepare(`UPDATE approval_requests SET outcome = ? WHERE workspace_id = ? AND id = ?`).run(outcome, workspaceId, id);
}

export function hasPendingApproval(db: DatabaseSync, workspaceId: string, actionId: string, key: string): boolean {
  const row = db
    .prepare(`SELECT 1 FROM approval_requests WHERE workspace_id = ? AND action_id = ? AND status = 'pending' AND json_extract(payload, '$.key') = ?`)
    .get(workspaceId, actionId, key);
  return Boolean(row);
}

// ---------------------------------------------------------------- consent and settings

export type ConsentSources = { posts: boolean; thoughtsDiary: boolean; tasksObjectives: boolean; runs: boolean; activity: boolean };

export type EngineConsent = EngineSettings & {
  sources: ConsentSources;
  pausedUntil: string | null;
  firstRunSeenAt: string | null;
  /** When the engine first existed here: check-ins scheduled before it are never made up. */
  createdAt: string;
};

/** Creates the row with its defaults (analysis on) the first time it is read or written. */
function ensureConsent(db: DatabaseSync, workspaceId: string, nowIso: string): void {
  db.prepare(`INSERT OR IGNORE INTO engine_consent (workspace_id, created_at, updated_at) VALUES (?, ?, ?)`).run(workspaceId, nowIso, nowIso);
}

/** The row exists from the first read on: analysis is on by default. */
export function getConsent(db: DatabaseSync, workspaceId: string, nowIso: string): EngineConsent {
  ensureConsent(db, workspaceId, nowIso);
  const r = db.prepare(`SELECT * FROM engine_consent WHERE workspace_id = ?`).get(workspaceId)!;
  const pausedUntil = r.paused_until == null ? null : String(r.paused_until);
  return {
    sources: {
      posts: Number(r.posts) === 1,
      thoughtsDiary: Number(r.thoughts_diary) === 1,
      tasksObjectives: Number(r.tasks_objectives) === 1,
      runs: Number(r.runs) === 1,
      activity: Number(r.activity) === 1,
    },
    pausedUntil,
    paused: pausedUntil !== null && pausedUntil > nowIso,
    frequency: String(r.frequency) as Frequency,
    quietStart: String(r.quiet_start),
    quietEnd: String(r.quiet_end),
    checkInTimes: json<string[]>(r.check_in_times, ["08:00", "13:00", "18:00"]),
    reactions: Number(r.reactions) === 1,
    maxCards: Number(r.max_cards),
    firstRunSeenAt: r.first_run_seen_at == null ? null : String(r.first_run_seen_at),
    createdAt: r.created_at == null ? nowIso : String(r.created_at),
  };
}

const SOURCE_COLUMNS: Record<keyof ConsentSources, string> = {
  posts: "posts",
  thoughtsDiary: "thoughts_diary",
  tasksObjectives: "tasks_objectives",
  runs: "runs",
  activity: "activity",
};

export function setSource(db: DatabaseSync, workspaceId: string, source: keyof ConsentSources, on: boolean, now: string): void {
  ensureConsent(db, workspaceId, now);
  db.prepare(`UPDATE engine_consent SET ${SOURCE_COLUMNS[source]} = ?, updated_at = ? WHERE workspace_id = ?`).run(on ? 1 : 0, now, workspaceId);
}

export function setPausedUntil(db: DatabaseSync, workspaceId: string, until: string | null, now: string): void {
  ensureConsent(db, workspaceId, now);
  db.prepare(`UPDATE engine_consent SET paused_until = ?, updated_at = ? WHERE workspace_id = ?`).run(until, now, workspaceId);
}

export function setSchedule(
  db: DatabaseSync,
  workspaceId: string,
  s: Pick<EngineSettings, "frequency" | "quietStart" | "quietEnd" | "checkInTimes" | "reactions" | "maxCards">,
  now: string,
): void {
  ensureConsent(db, workspaceId, now);
  db.prepare(
    `UPDATE engine_consent SET frequency = ?, quiet_start = ?, quiet_end = ?, check_in_times = ?, reactions = ?, max_cards = ?, updated_at = ? WHERE workspace_id = ?`,
  ).run(s.frequency, s.quietStart, s.quietEnd, JSON.stringify(s.checkInTimes), s.reactions ? 1 : 0, s.maxCards, now, workspaceId);
}

export function markFirstRunSeen(db: DatabaseSync, workspaceId: string, now: string): void {
  ensureConsent(db, workspaceId, now);
  db.prepare(`UPDATE engine_consent SET first_run_seen_at = COALESCE(first_run_seen_at, ?), updated_at = ? WHERE workspace_id = ?`).run(now, now, workspaceId);
}
