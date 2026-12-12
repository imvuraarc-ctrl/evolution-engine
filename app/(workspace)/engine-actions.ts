"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import * as approvals from "@/server/services/approvals";
import * as engine from "@/server/services/engine";
import * as policies from "@/server/services/engine-policies";
import * as posts from "@/server/services/posts";
import { getWorkspaceContext } from "@/server/workspace-context";

/*
 * Server Actions for Home and "What the engine knows". They are public
 * endpoints: every input is checked here, and every write goes through a
 * service that checks who is acting. Only the owner (a person) can answer
 * the engine's cards, approve a request or change its controls.
 */

const UNEXPECTED = "Something went wrong. Please try again.";
const ok = (message: string): ActionState => ({ status: "success", message, nonce: Date.now() });
const fail = (message: string): ActionState => ({ status: "error", message, nonce: Date.now() });

function refresh() {
  revalidatePath("/", "layout");
}

async function attempt(label: string, work: () => Promise<ActionState> | ActionState): Promise<ActionState> {
  try {
    const result = await work();
    refresh();
    return result;
  } catch (error) {
    console.error(`${label} failed`, error instanceof Error ? error.name : "unknown");
    return fail(UNEXPECTED);
  }
}

const toState = (r: { ok: boolean; message: string }) => (r.ok ? ok(r.message) : fail(r.message));
const isId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f-]{36}$/.test(value);

// ---------------------------------------------------------------- posts

export async function setPostAnalysableAction(postId: string, analysable: boolean): Promise<ActionState> {
  if (!isId(postId) || typeof analysable !== "boolean") return fail("That post is gone.");
  return attempt("Set analysable", async () => {
    const done = posts.setPostAnalysable(await getWorkspaceContext(), postId, analysable);
    return done ? ok(analysable ? "The engine may read this post." : "The engine won't read this post.") : fail("That post is gone.");
  });
}

export async function deletePostAction(postId: string): Promise<ActionState> {
  if (!isId(postId)) return fail("That post is gone.");
  return attempt("Delete post", async () => (posts.deletePost(await getWorkspaceContext(), postId) ? ok("Post deleted, with its files.") : fail("That post is gone.")));
}

// ---------------------------------------------------------------- the engine's cards

export async function doSuggestionAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That card is gone.");
  return attempt("Do suggestion", async () => toState(engine.doSuggestion(await getWorkspaceContext(), id)));
}

export async function snoozeSuggestionAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That card is gone.");
  return attempt("Snooze suggestion", async () => toState(engine.snoozeSuggestion(await getWorkspaceContext(), id)));
}

const REASONS = ["wrong", "timing", "too_personal"] as const;

export async function dismissSuggestionAction(id: string, reason: string | null): Promise<ActionState> {
  if (!isId(id)) return fail("That card is gone.");
  const why = reason === null ? null : REASONS.find((r) => r === reason);
  if (why === undefined) return fail("Choose one of the reasons.");
  return attempt("Dismiss suggestion", async () => toState(engine.dismissSuggestion(await getWorkspaceContext(), id, why)));
}

export async function restoreSuggestionAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That card is gone.");
  return attempt("Restore suggestion", async () => toState(engine.restoreSuggestion(await getWorkspaceContext(), id)));
}

export async function undoActionAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That action is gone.");
  return attempt("Undo", async () => toState(engine.undoAction(await getWorkspaceContext(), id)));
}

export async function redoActionAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That action is gone.");
  return attempt("Redo", async () => toState(engine.redoAction(await getWorkspaceContext(), id)));
}

export async function neverOnItsOwnAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That action is gone.");
  return attempt("Never on its own", async () => toState(engine.neverOnItsOwn(await getWorkspaceContext(), id)));
}

export async function approveRequestAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That request is gone.");
  return attempt("Approve", async () => toState(await approvals.approveRequest(await getWorkspaceContext(), id)));
}

export async function declineRequestAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That request is gone.");
  return attempt("Decline", async () => toState(approvals.declineRequest(await getWorkspaceContext(), id)));
}

export async function checkInNowAction(): Promise<ActionState> {
  return attempt("Check in now", async () => {
    const result = await engine.checkInNow(await getWorkspaceContext());
    switch (result.status) {
      case "ran":
        return ok(result.cards + result.actions === 0 ? "Checked in. Nothing needed your attention." : `Checked in: ${result.cards + result.actions} new ${result.cards + result.actions === 1 ? "card" : "cards"}.`);
      case "waiting_for_approval":
        return ok("It needs your yes first: see the request at the top of Home.");
      case "skipped":
      case "denied":
      case "failed":
        return fail(result.reason);
    }
  });
}

// ---------------------------------------------------------------- controls

const PAUSES = ["day", "week", "until_on", "resume"] as const;

export async function pauseEngineAction(how: string): Promise<ActionState> {
  const choice = PAUSES.find((p) => p === how);
  if (!choice) return fail("Choose how long to pause.");
  return attempt("Pause engine", async () => toState(engine.pauseEngine(await getWorkspaceContext(), choice)));
}

const SOURCES = ["posts", "thoughtsDiary", "tasksObjectives", "runs", "activity"] as const;

export async function setEngineSourceAction(source: string, on: boolean): Promise<ActionState> {
  const which = SOURCES.find((s) => s === source);
  if (!which || typeof on !== "boolean") return fail("Choose a source.");
  return attempt("Set source", async () => toState(engine.setEngineSource(await getWorkspaceContext(), which, on)));
}

export async function saveEngineScheduleAction(_previous: ActionState, form: FormData): Promise<ActionState> {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  return attempt("Save schedule", async () =>
    toState(
      engine.updateEngineSchedule(await getWorkspaceContext(), {
        frequency: text("frequency"),
        quietStart: text("quietStart"),
        quietEnd: text("quietEnd"),
        checkInTimes: [text("time1"), text("time2"), text("time3")],
        reactions: form.get("reactions") === "on",
        maxCards: Number(text("maxCards")),
      }),
    ),
  );
}

export async function firstRunSeenAction(): Promise<ActionState> {
  return attempt("First run seen", async () => {
    engine.markFirstRunSeen(await getWorkspaceContext());
    return ok("Saved. All of this is also in Settings → What the engine knows.");
  });
}

// ---------------------------------------------------------------- rules

export async function createPolicyAction(_previous: ActionState, form: FormData): Promise<ActionState> {
  const agentId = String(form.get("agentId") ?? "");
  const time = String(form.get("time") ?? "");
  if (!isId(agentId)) return fail("Choose one of your agents.");
  return attempt("Create rule", async () => toState(policies.createRunAgentPolicy(await getWorkspaceContext(), agentId, time)));
}

export async function setPolicyEnabledAction(id: string, enabled: boolean): Promise<ActionState> {
  if (!isId(id) || typeof enabled !== "boolean") return fail("That rule is gone.");
  return attempt("Toggle rule", async () => toState(policies.setPolicyEnabled(await getWorkspaceContext(), id, enabled)));
}

export async function deletePolicyAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That rule is gone.");
  return attempt("Delete rule", async () => toState(policies.deletePolicy(await getWorkspaceContext(), id)));
}

// ---------------------------------------------------------------- what the engine knows

export async function editInsightAction(id: string, statement: string): Promise<ActionState> {
  if (!isId(id) || typeof statement !== "string") return fail("That item is gone.");
  return attempt("Edit insight", async () => toState(engine.editInsight(await getWorkspaceContext(), id, statement)));
}

export async function deleteInsightAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That item is gone.");
  return attempt("Delete insight", async () => toState(engine.removeInsight(await getWorkspaceContext(), id)));
}

export async function deleteFeedbackAction(id: string): Promise<ActionState> {
  if (!isId(id)) return fail("That item is gone.");
  return attempt("Delete feedback", async () => toState(engine.removeFeedback(await getWorkspaceContext(), id)));
}

export async function forgetEverythingAction(): Promise<ActionState> {
  return attempt("Forget everything", async () => toState(engine.forgetEverything(await getWorkspaceContext())));
}
