import type { BudgetRecord } from "./token-budget";
import { readString, type FieldErrors, type FieldSource, type ValidationResult } from "./validation";

export const MESSAGE_MAX_LENGTH = 8000;

export const COMPOSER_MODES = ["ask", "plan"] as const;
export type ComposerMode = (typeof COMPOSER_MODES)[number];

export type MessageRole = "user" | "assistant";
export type MessageKind = "chat" | "plan";
export type MessageStatus = "complete" | "error";

export type Conversation = {
  id: string;
  workspaceId: string;
  projectId: string | null;
  projectName: string | null;
  title: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
};

export type Message = {
  id: string;
  conversationId: string;
  role: MessageRole;
  /** `plan` messages carry a structured plan proposal. */
  kind: MessageKind;
  status: MessageStatus;
  content: string;
  provider: string | null;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  errorCode: string | null;
  /** Context-budget diagnostics (all null for user messages and older replies). */
  budget: BudgetRecord;
  createdAt: string;
};

export type MessageInput = {
  content: string;
  mode: ComposerMode;
  /** Optional project focus, only used when starting a conversation. */
  projectId: string | null;
};

export type MessageField = "content" | "mode" | "projectId";

export function validateMessageInput(source: FieldSource): ValidationResult<MessageInput, MessageField> {
  const content = readString(source, "content");
  const mode = readString(source, "mode") || "ask";
  const projectId = readString(source, "projectId") || null;
  const fieldErrors: FieldErrors<MessageField> = {};

  if (!content) fieldErrors.content = "Write a message first.";
  else if (content.length > MESSAGE_MAX_LENGTH)
    fieldErrors.content = `Keep messages under ${MESSAGE_MAX_LENGTH.toLocaleString("en")} characters.`;
  if (mode !== "ask" && mode !== "plan") fieldErrors.mode = "Choose Ask or Plan.";

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return { ok: true, data: { content, mode: mode as ComposerMode, projectId } };
}

/** Conversation titles come from the first message — no AI call needed. */
export function titleFromMessage(content: string): string {
  const firstLine = content.split(/\r?\n/).find((line) => line.trim())?.trim() ?? "New conversation";
  return firstLine.length > 70 ? `${firstLine.slice(0, 67).trimEnd()}…` : firstLine;
}
