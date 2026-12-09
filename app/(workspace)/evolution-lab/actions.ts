"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { validateMessageInput } from "@/lib/domain/conversations";
import * as intelligence from "@/server/services/intelligence";
import { getWorkspaceContext } from "@/server/workspace-context";

/** Result of sending a message or retrying a reply. */
export type ChatActionState =
  | { status: "idle" }
  | { status: "sent"; conversationId: string; replyError: string | null; nonce: number }
  | { status: "error"; message: string; fieldErrors?: { content?: string; projectId?: string }; nonce: number };

function chatResult(result: intelligence.SendResult): ChatActionState {
  if (result.ok) {
    return {
      status: "sent",
      conversationId: result.conversationId,
      replyError: result.replyStatus === "error" ? result.replyMessage : null,
      nonce: Date.now(),
    };
  }
  return {
    status: "error",
    message: result.message,
    fieldErrors: result.reason === "invalid" ? result.fieldErrors : undefined,
    nonce: Date.now(),
  };
}

export async function sendMessageAction(
  conversationId: string | null,
  _prev: ChatActionState,
  formData: FormData,
): Promise<ChatActionState> {
  const parsed = validateMessageInput(formData);
  if (!parsed.ok) {
    return {
      status: "error",
      message: parsed.fieldErrors.content ?? parsed.fieldErrors.mode ?? "Check your message.",
      fieldErrors: { content: parsed.fieldErrors.content },
      nonce: Date.now(),
    };
  }
  try {
    const ctx = await getWorkspaceContext();
    const result = await intelligence.sendMessage(
      ctx,
      typeof conversationId === "string" ? conversationId : null,
      parsed.data,
    );
    if (result.ok) revalidatePath("/", "layout");
    return chatResult(result);
  } catch (error) {
    console.error("sendMessageAction failed", error);
    return { status: "error", message: "Your message could not be sent. Please try again.", nonce: Date.now() };
  }
}

export async function retryReplyAction(conversationId: string): Promise<ChatActionState> {
  try {
    const result = await intelligence.retryLastReply(await getWorkspaceContext(), String(conversationId));
    if (result.ok) revalidatePath("/", "layout");
    return chatResult(result);
  } catch (error) {
    console.error("retryReplyAction failed", error);
    return { status: "error", message: "The reply could not be retried. Please try again.", nonce: Date.now() };
  }
}

export async function deleteConversationAction(conversationId: string): Promise<ActionState> {
  try {
    const deleted = intelligence.deleteConversation(await getWorkspaceContext(), String(conversationId));
    revalidatePath("/", "layout");
    return deleted
      ? { status: "success", message: "Conversation deleted.", redirectTo: "/evolution-lab", nonce: Date.now() }
      : { status: "error", message: "This conversation was already deleted.", nonce: Date.now() };
  } catch (error) {
    console.error("deleteConversationAction failed", error);
    return { status: "error", message: "The conversation could not be deleted.", nonce: Date.now() };
  }
}

/**
 * Protected: reaching this action is the person's explicit confirmation
 * (it is only invoked from the confirmation dialog). The model can never call it.
 */
export async function applyPlanAction(
  proposalId: string,
  projectId: string,
  objectiveIndexes: number[],
): Promise<ActionState> {
  const indexes = Array.isArray(objectiveIndexes)
    ? objectiveIndexes.filter((value) => Number.isInteger(value)).slice(0, 50)
    : [];
  try {
    const result = intelligence.applyPlan(
      await getWorkspaceContext(),
      String(proposalId),
      String(projectId),
      indexes,
      true,
    );
    if (!result.ok) return { status: "error", message: result.message, nonce: Date.now() };
    revalidatePath("/", "layout");
    return {
      status: "success",
      message: `Added ${result.created} objective${result.created === 1 ? "" : "s"} to “${result.projectName}”.`,
      nonce: Date.now(),
    };
  } catch (error) {
    console.error("applyPlanAction failed", error);
    return { status: "error", message: "The plan could not be applied. Nothing was changed.", nonce: Date.now() };
  }
}

export async function dismissPlanAction(proposalId: string): Promise<ActionState> {
  try {
    const dismissed = intelligence.dismissPlan(await getWorkspaceContext(), String(proposalId));
    revalidatePath("/", "layout");
    return dismissed
      ? { status: "success", message: "Plan dismissed.", nonce: Date.now() }
      : { status: "error", message: "This plan was already handled.", nonce: Date.now() };
  } catch (error) {
    console.error("dismissPlanAction failed", error);
    return { status: "error", message: "The plan could not be dismissed.", nonce: Date.now() };
  }
}
