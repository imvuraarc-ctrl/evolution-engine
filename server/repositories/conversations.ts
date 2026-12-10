import "server-only";
import type { DatabaseSync, SQLRow } from "node:sqlite";
import type {
  Conversation,
  Message,
  MessageKind,
  MessageRole,
  MessageStatus,
} from "@/lib/domain/conversations";
import type { Plan, PlanProposal, PlanStatus } from "@/lib/domain/plans";
import type { BudgetRecord } from "@/lib/domain/token-budget";
import { BUDGET_COLUMNS, budgetValues, toBudgetRecord } from "./agent-tasks";

/* ---------- conversations ---------- */

const CONVERSATION_SELECT = `
  SELECT c.*, p.name AS project_name,
    (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
  FROM conversations c
  LEFT JOIN projects p ON p.id = c.project_id
`;

function toConversation(row: SQLRow): Conversation {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    projectId: row.project_id == null ? null : String(row.project_id),
    projectName: row.project_name == null ? null : String(row.project_name),
    title: String(row.title),
    messageCount: Number(row.message_count ?? 0),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listConversations(db: DatabaseSync, workspaceId: string, limit = 50): Conversation[] {
  return db
    .prepare(`${CONVERSATION_SELECT} WHERE c.workspace_id = ? ORDER BY c.updated_at DESC LIMIT ?`)
    .all(workspaceId, limit)
    .map(toConversation);
}

export function findConversation(db: DatabaseSync, workspaceId: string, id: string): Conversation | null {
  const row = db.prepare(`${CONVERSATION_SELECT} WHERE c.workspace_id = ? AND c.id = ?`).get(workspaceId, id);
  return row ? toConversation(row) : null;
}

export function insertConversation(
  db: DatabaseSync,
  values: { workspaceId: string; projectId: string | null; title: string; createdBy: string; now: string },
): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO conversations (id, workspace_id, project_id, title, created_by, agent_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
  ).run(id, values.workspaceId, values.projectId, values.title, values.createdBy, values.now, values.now);
  return id;
}

export function touchConversation(db: DatabaseSync, workspaceId: string, id: string, now: string): void {
  db.prepare("UPDATE conversations SET updated_at = ? WHERE workspace_id = ? AND id = ?").run(now, workspaceId, id);
}

export function deleteConversation(db: DatabaseSync, workspaceId: string, id: string): boolean {
  const result = db.prepare("DELETE FROM conversations WHERE workspace_id = ? AND id = ?").run(workspaceId, id);
  return Number(result.changes) > 0;
}

/* ---------- messages ---------- */

function toMessage(row: SQLRow): Message {
  return {
    id: String(row.id),
    conversationId: String(row.conversation_id),
    role: String(row.role) as MessageRole,
    kind: String(row.kind) as MessageKind,
    status: String(row.status) as MessageStatus,
    content: String(row.content),
    provider: row.provider == null ? null : String(row.provider),
    model: row.model == null ? null : String(row.model),
    inputTokens: row.input_tokens == null ? null : Number(row.input_tokens),
    outputTokens: row.output_tokens == null ? null : Number(row.output_tokens),
    errorCode: row.error_code == null ? null : String(row.error_code),
    budget: toBudgetRecord(row),
    createdAt: String(row.created_at),
  };
}

export function listMessages(db: DatabaseSync, workspaceId: string, conversationId: string): Message[] {
  return db
    .prepare(
      `SELECT * FROM messages WHERE workspace_id = ? AND conversation_id = ?
       ORDER BY created_at ASC, rowid ASC`,
    )
    .all(workspaceId, conversationId)
    .map(toMessage);
}

export type NewMessage = Omit<Message, "id" | "createdAt" | "budget"> & {
  authorId: string | null;
  /** Context-budget diagnostics; only assistant replies carry them. */
  budget?: BudgetRecord;
};

export function insertMessage(db: DatabaseSync, workspaceId: string, message: NewMessage, now: string): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO messages
       (id, workspace_id, conversation_id, role, kind, status, content, author_id,
        provider, model, input_tokens, output_tokens, error_code, created_at, ${BUDGET_COLUMNS})
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    workspaceId,
    message.conversationId,
    message.role,
    message.kind,
    message.status,
    message.content,
    message.authorId,
    message.provider,
    message.model,
    message.inputTokens,
    message.outputTokens,
    message.errorCode,
    now,
    ...budgetValues(message.budget),
  );
  return id;
}

export function deleteMessage(db: DatabaseSync, workspaceId: string, id: string): void {
  db.prepare("DELETE FROM messages WHERE workspace_id = ? AND id = ?").run(workspaceId, id);
}

/** Requests sent by people in the workspace since `sinceIso` (rate limiting). */
export function countUserMessagesSince(db: DatabaseSync, workspaceId: string, sinceIso: string): number {
  const row = db
    .prepare("SELECT COUNT(*) AS n FROM messages WHERE workspace_id = ? AND role = 'user' AND created_at >= ?")
    .get(workspaceId, sinceIso);
  return Number(row?.n ?? 0);
}

/** Tokens consumed by the workspace since `sinceIso` (daily budget). */
export function sumTokensSince(db: DatabaseSync, workspaceId: string, sinceIso: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(COALESCE(input_tokens, 0) + COALESCE(output_tokens, 0)), 0) AS n
       FROM messages WHERE workspace_id = ? AND created_at >= ?`,
    )
    .get(workspaceId, sinceIso);
  return Number(row?.n ?? 0);
}

/* ---------- plan proposals ---------- */

const PROPOSAL_SELECT = `
  SELECT pp.*, p.name AS accepted_project_name
  FROM plan_proposals pp
  LEFT JOIN projects p ON p.id = pp.accepted_project_id
`;

function toProposal(row: SQLRow): PlanProposal {
  return {
    id: String(row.id),
    conversationId: String(row.conversation_id),
    messageId: String(row.message_id),
    status: String(row.status) as PlanStatus,
    plan: JSON.parse(String(row.plan_json)) as Plan,
    acceptedProjectId: row.accepted_project_id == null ? null : String(row.accepted_project_id),
    acceptedProjectName: row.accepted_project_name == null ? null : String(row.accepted_project_name),
    createdAt: String(row.created_at),
  };
}

export function listProposals(db: DatabaseSync, workspaceId: string, conversationId: string): PlanProposal[] {
  return db
    .prepare(`${PROPOSAL_SELECT} WHERE pp.workspace_id = ? AND pp.conversation_id = ?`)
    .all(workspaceId, conversationId)
    .map(toProposal);
}

export function findProposal(db: DatabaseSync, workspaceId: string, id: string): PlanProposal | null {
  const row = db.prepare(`${PROPOSAL_SELECT} WHERE pp.workspace_id = ? AND pp.id = ?`).get(workspaceId, id);
  return row ? toProposal(row) : null;
}

export function insertProposal(
  db: DatabaseSync,
  values: { workspaceId: string; conversationId: string; messageId: string; plan: Plan; now: string },
): string {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO plan_proposals
       (id, workspace_id, conversation_id, message_id, status, plan_json, accepted_project_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'proposed', ?, NULL, ?, ?)`,
  ).run(id, values.workspaceId, values.conversationId, values.messageId, JSON.stringify(values.plan), values.now, values.now);
  return id;
}

export function updateProposalStatus(
  db: DatabaseSync,
  workspaceId: string,
  id: string,
  status: PlanStatus,
  acceptedProjectId: string | null,
  now: string,
): void {
  db.prepare(
    `UPDATE plan_proposals SET status = ?, accepted_project_id = ?, updated_at = ?
     WHERE workspace_id = ? AND id = ?`,
  ).run(status, acceptedProjectId, now, workspaceId, id);
}
