import "server-only";
import { io } from "next/cache";
import { titleFromMessage, type ComposerMode, type Message, type MessageInput } from "@/lib/domain/conversations";
import { objectiveDescriptionFromPlan, parsePlan, planAsText } from "@/lib/domain/plans";
import { budgetRecord, planBudget, REPLY_FLOORS, requiredPart, type BudgetRecord } from "@/lib/domain/token-budget";
import { AIProviderError, describeConfiguration, getActiveProvider, type AIProvider, type ChatTurn } from "../ai";
import { getDb, transaction } from "../db/connection";
import { buildWorkspaceContext } from "../intelligence/context";
import { chatSystemParts, planSystemParts } from "../intelligence/prompts";
import { recordActivity } from "../repositories/activity";
import * as conversations from "../repositories/conversations";
import { insertObjective } from "../repositories/objectives";
import { findProject, touchProject } from "../repositories/projects";
import { authorize, getPolicyLimits, getRequestsThisMinute, getUsageToday } from "../security/permissions";
import { getWorkspaceContext, type WorkspaceContext } from "../workspace-context";
import { nowIso } from "./result";
import { trackReply } from "./work-in-progress";

/**
 * Orchestrates conversations: permission checks → context retrieval →
 * provider call → persistence. Models only ever produce text or a plan
 * *proposal*; nothing they return can change data by itself.
 */

const HISTORY_CHAR_BUDGET = 30_000;
const HISTORY_MAX_TURNS = 30;

export type SendFailure =
  | { ok: false; reason: "denied" | "not_configured" | "not_found"; message: string }
  | { ok: false; reason: "invalid"; message: string; fieldErrors: { projectId?: string } };

export type SendResult =
  | { ok: true; conversationId: string; replyStatus: "complete" | "error"; replyMessage: string | null }
  | SendFailure;

/* ---------------- reads ---------------- */

/** Secret-free provider status (reads env at request time, never at build). */
export async function getAIConfiguration() {
  await io();
  return describeConfiguration();
}

export async function getPolicySummary() {
  await io();
  const ctx = await getWorkspaceContext();
  return { limits: getPolicyLimits(), usage: getUsageToday(ctx), requests: getRequestsThisMinute(ctx) };
}

export async function getLabOverview(ctx: WorkspaceContext) {
  await io();
  const configuration = describeConfiguration();
  return {
    configuration,
    conversations: conversations.listConversations(getDb(), ctx.workspaceId),
    usage: getUsageToday(ctx),
    limits: getPolicyLimits(),
  };
}

export async function getConversationDetail(ctx: WorkspaceContext, id: string) {
  await io();
  const db = getDb();
  const conversation = conversations.findConversation(db, ctx.workspaceId, id);
  if (!conversation) return null;
  return {
    conversation,
    messages: conversations.listMessages(db, ctx.workspaceId, id),
    proposals: conversations.listProposals(db, ctx.workspaceId, id),
    context: buildWorkspaceContext(db, ctx.workspaceId, conversation.projectId).summary,
  };
}

export async function getContextSummary(ctx: WorkspaceContext, projectId: string | null) {
  await io();
  return buildWorkspaceContext(getDb(), ctx.workspaceId, projectId).summary;
}

/* ---------------- conversation turns ---------------- */

/**
 * Checks a chat request just before it is sent. An allowed `ai.reply` /
 * `ai.plan` decision is what the per-minute rate limit counts, so the
 * provider is checked first: a request that cannot be sent is not counted.
 */
function preflight(ctx: WorkspaceContext, mode: ComposerMode): { provider: AIProvider } | SendFailure {
  const provider = getActiveProvider();
  if (!provider) {
    return {
      ok: false,
      reason: "not_configured",
      message: "No AI provider is configured. Add an API key on the server to use the Evolution Lab.",
    };
  }

  const decision = authorize(ctx, mode === "plan" ? "ai.plan" : "ai.reply");
  if (!decision.allowed) return { ok: false, reason: "denied", message: decision.reason };
  authorize(ctx, "workspace.read");
  return { provider };
}

export async function sendMessage(
  ctx: WorkspaceContext,
  conversationId: string | null,
  input: MessageInput,
): Promise<SendResult> {
  const ready = preflight(ctx, input.mode);
  if ("ok" in ready) return ready;

  const opened = transaction((db) => {
    const now = nowIso();
    let id = conversationId;
    let projectId: string | null = null;

    if (id) {
      const existing = conversations.findConversation(db, ctx.workspaceId, id);
      if (!existing) return { ok: false as const, reason: "not_found" as const };
      projectId = existing.projectId;
    } else {
      if (input.projectId && !findProject(db, ctx.workspaceId, input.projectId)) {
        return { ok: false as const, reason: "invalid" as const };
      }
      projectId = input.projectId;
      id = conversations.insertConversation(db, {
        workspaceId: ctx.workspaceId,
        projectId,
        title: titleFromMessage(input.content),
        createdBy: ctx.actor.id,
        now,
      });
    }

    conversations.insertMessage(
      db,
      ctx.workspaceId,
      {
        conversationId: id,
        role: "user",
        kind: input.mode === "plan" ? "plan" : "chat",
        status: "complete",
        content: input.content,
        authorId: ctx.actor.id,
        provider: null,
        model: null,
        inputTokens: null,
        outputTokens: null,
        errorCode: null,
      },
      now,
    );
    conversations.touchConversation(db, ctx.workspaceId, id, now);
    return { ok: true as const, id, projectId };
  });

  if (!opened.ok) {
    return opened.reason === "not_found"
      ? { ok: false, reason: "not_found", message: "This conversation no longer exists." }
      : {
          ok: false,
          reason: "invalid",
          message: "That project no longer exists.",
          fieldErrors: { projectId: "Choose another project." },
        };
  }

  const reply = await generateReply(ctx, ready.provider, opened.id, opened.projectId, input.mode);
  return { ok: true, conversationId: opened.id, ...reply };
}

/** Re-runs the last request when the previous reply failed. */
export async function retryLastReply(ctx: WorkspaceContext, conversationId: string): Promise<SendResult> {
  const db = getDb();
  const conversation = conversations.findConversation(db, ctx.workspaceId, conversationId);
  if (!conversation) return { ok: false, reason: "not_found", message: "This conversation no longer exists." };

  const history = conversations.listMessages(db, ctx.workspaceId, conversationId);
  const last = history.at(-1);
  if (!last || last.role !== "assistant" || last.status !== "error") {
    return { ok: false, reason: "not_found", message: "There is no failed reply to retry." };
  }

  const mode: ComposerMode = last.kind === "plan" ? "plan" : "ask";
  const ready = preflight(ctx, mode);
  if ("ok" in ready) return ready;

  conversations.deleteMessage(db, ctx.workspaceId, last.id);
  const reply = await generateReply(ctx, ready.provider, conversationId, conversation.projectId, mode);
  return { ok: true, conversationId, ...reply };
}

/**
 * Converts stored messages into provider turns within a size cap. Returns how
 * many older turns the cap left out, so the context budget can say so.
 */
function toTurns(messages: Message[]): { turns: ChatTurn[]; omitted: number } {
  const turns: ChatTurn[] = [];
  for (const message of messages) {
    if (message.status !== "complete") continue;
    const previous = turns.at(-1);
    // Providers expect alternating roles; merge consecutive same-role turns
    // (e.g. two user messages around a failed reply).
    if (previous && previous.role === message.role) previous.content += `\n\n${message.content}`;
    else turns.push({ role: message.role, content: message.content });
  }

  const kept: ChatTurn[] = [];
  let size = 0;
  for (let i = turns.length - 1; i >= 0 && kept.length < HISTORY_MAX_TURNS; i--) {
    size += turns[i].content.length;
    if (size > HISTORY_CHAR_BUDGET && kept.length > 0) break;
    kept.unshift(turns[i]);
  }
  while (kept.length && kept[0].role !== "user") kept.shift();
  return { turns: kept, omitted: turns.length - kept.length };
}

async function generateReply(
  ctx: WorkspaceContext,
  provider: AIProvider,
  conversationId: string,
  projectId: string | null,
  mode: ComposerMode,
): Promise<{ replyStatus: "complete" | "error"; replyMessage: string | null }> {
  const db = getDb();
  const limits = getPolicyLimits();
  const context = buildWorkspaceContext(db, ctx.workspaceId, projectId);
  const { turns, omitted } = toTurns(conversations.listMessages(db, ctx.workspaceId, conversationId));
  const kind = mode === "plan" ? "plan" : "chat";

  const base = {
    conversationId,
    role: "assistant" as const,
    kind: kind as "chat" | "plan",
    authorId: null,
    provider: provider.id,
    model: provider.model,
  };

  const save = (values: {
    status: "complete" | "error";
    content: string;
    inputTokens?: number | null;
    outputTokens?: number | null;
    model?: string;
    errorCode?: string | null;
    plan?: ReturnType<typeof parsePlan>;
    budget?: BudgetRecord;
  }) =>
    transaction((tx) => {
      const now = nowIso();
      const messageId = conversations.insertMessage(
        tx,
        ctx.workspaceId,
        {
          ...base,
          model: values.model ?? base.model,
          status: values.status,
          content: values.content,
          inputTokens: values.inputTokens ?? null,
          outputTokens: values.outputTokens ?? null,
          errorCode: values.errorCode ?? null,
          budget: values.budget,
        },
        now,
      );
      if (values.plan?.ok) {
        conversations.insertProposal(tx, {
          workspaceId: ctx.workspaceId,
          conversationId,
          messageId,
          plan: values.plan.plan,
          now,
        });
      }
      conversations.touchConversation(tx, ctx.workspaceId, conversationId, now);
    });

  // Fit the request to the model's context window before sending. The latest message and the rules are
  // required; older turns are dropped first, then the workspace snapshot is shortened, each with a marker.
  const latest = turns.at(-1)?.role === "user" ? turns.at(-1)! : null;
  const plan = planBudget({
    contextWindow: provider.contextWindow,
    maxReplyTokens: mode === "plan" ? limits.maxPlanTokens : limits.maxReplyTokens,
    replyFloor: mode === "plan" ? REPLY_FLOORS.plan : REPLY_FLOORS.chat,
    subject: "lab",
    system: mode === "plan" ? planSystemParts(context.text) : chatSystemParts(context.text),
    history: latest ? turns.slice(0, -1) : turns,
    historyOmitted: omitted,
    user: latest ? [requiredPart(latest.content)] : [],
  });
  if (!plan.ok) {
    save({ status: "error", content: plan.message, errorCode: plan.code, budget: budgetRecord(plan.diagnostics) });
    return { replyStatus: "error", replyMessage: plan.message };
  }
  let budget = budgetRecord(plan.diagnostics);

  try {
    const result = await trackReply(ctx.workspaceId, () =>
      provider.generate({
        system: plan.system,
        messages: plan.messages,
        maxOutputTokens: plan.maxOutputTokens,
      }),
    );
    budget = budgetRecord(plan.diagnostics, result.truncated);
    const usage = { inputTokens: result.usage.inputTokens, outputTokens: result.usage.outputTokens, model: result.model, budget };

    if (mode === "plan") {
      const plan = parsePlan(result.text);
      if (!plan.ok) {
        const message = `The model's response could not be turned into a valid plan (${plan.reason}) Try rephrasing the request, or retry.`;
        save({ status: "error", content: message, errorCode: "invalid_plan", ...usage });
        return { replyStatus: "error", replyMessage: message };
      }
      save({ status: "complete", content: planAsText(plan.plan), plan, ...usage });
      return { replyStatus: "complete", replyMessage: null };
    }

    const content = result.truncated
      ? `${result.text}\n\n[This reply was shortened because it reached the length limit.]`
      : result.text;
    save({ status: "complete", content, ...usage });
    return { replyStatus: "complete", replyMessage: null };
  } catch (error) {
    if (error instanceof AIProviderError) {
      // Server log only: code, HTTP status and a trimmed vendor message. Never the key.
      console.error(`[ai] ${provider.id} request failed`, { code: error.code, status: error.status, detail: error.detail });
      save({ status: "error", content: error.message, errorCode: error.code, budget });
      return { replyStatus: "error", replyMessage: error.message };
    }
    console.error("[ai] unexpected failure", error);
    const message = "Something went wrong while generating a reply. Try again.";
    save({ status: "error", content: message, errorCode: "unexpected", budget });
    return { replyStatus: "error", replyMessage: message };
  }
}

/* ---------------- conversations & plans ---------------- */

export function deleteConversation(ctx: WorkspaceContext, id: string): boolean {
  return conversations.deleteConversation(getDb(), ctx.workspaceId, id);
}

export type ApplyPlanResult =
  | { ok: true; created: number; projectId: string; projectName: string }
  | { ok: false; message: string };

/**
 * Protected action: turns selected objectives of a proposal into real
 * objectives. Runs only with an explicit confirmation from the person.
 */
export function applyPlan(
  ctx: WorkspaceContext,
  proposalId: string,
  projectId: string,
  objectiveIndexes: number[],
  confirmed: boolean,
): ApplyPlanResult {
  const decision = authorize(ctx, "plan.apply", { confirmed });
  if (!decision.allowed) return { ok: false, message: decision.reason };

  return transaction((db) => {
    const proposal = conversations.findProposal(db, ctx.workspaceId, proposalId);
    if (!proposal) return { ok: false, message: "This plan no longer exists." };
    if (proposal.status !== "proposed") return { ok: false, message: "This plan was already handled." };

    const project = findProject(db, ctx.workspaceId, projectId);
    if (!project) return { ok: false, message: "Choose an existing project." };

    const unique = [...new Set(objectiveIndexes)].filter(
      (i) => Number.isInteger(i) && i >= 0 && i < proposal.plan.objectives.length,
    );
    if (unique.length === 0) return { ok: false, message: "Select at least one objective to add." };

    const now = nowIso();
    for (const index of unique.sort((a, b) => a - b)) {
      const item = proposal.plan.objectives[index];
      const objective = insertObjective(
        db,
        ctx.workspaceId,
        {
          projectId: project.id,
          title: item.title,
          description: objectiveDescriptionFromPlan(item),
          status: "not_started",
          priority: item.priority,
          deadline: item.deadline,
        },
        now,
      );
      recordActivity(db, {
        workspaceId: ctx.workspaceId,
        entityType: "objective",
        entityId: objective.id,
        action: "created",
        summary: `Created objective “${objective.title}” from an Evolution Lab plan`,
        createdAt: now,
      });
    }
    touchProject(db, ctx.workspaceId, project.id, now);
    conversations.updateProposalStatus(db, ctx.workspaceId, proposal.id, "accepted", project.id, now);
    return { ok: true, created: unique.length, projectId: project.id, projectName: project.name };
  });
}

export function dismissPlan(ctx: WorkspaceContext, proposalId: string): boolean {
  const db = getDb();
  const proposal = conversations.findProposal(db, ctx.workspaceId, proposalId);
  if (!proposal || proposal.status !== "proposed") return false;
  conversations.updateProposalStatus(db, ctx.workspaceId, proposalId, "dismissed", null, nowIso());
  return true;
}
