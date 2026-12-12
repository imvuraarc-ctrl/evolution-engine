import "server-only";
import { getDb } from "../db/connection";
import * as engineRepo from "../repositories/engine";
import { authorize } from "../security/permissions";
import type { WorkspaceContext } from "../workspace-context";
import { runPolicy } from "./engine-policies";
import { runEngine } from "./engine";
import { nowIso } from "./result";

/**
 * Tier 3: protected actions wait here for the owner's yes, every time. Only a
 * person can decide; a request is decided once; approving runs exactly what
 * the request described, through the confirmation path of the permission
 * layer (`confirmed` set by a person). Declining does nothing at all.
 */

export type ApprovalResult = { ok: true; message: string } | { ok: false; message: string };

export async function approveRequest(ctx: WorkspaceContext, id: string): Promise<ApprovalResult> {
  if (ctx.actor.type !== "user") return { ok: false, message: "Only you can approve." };
  const db = getDb();
  const request = engineRepo.findApproval(db, ctx.workspaceId, id);
  if (!request) return { ok: false, message: "That request is gone." };
  if (request.actionId !== "ai.cloud") return { ok: false, message: "This kind of request can't be approved yet." };
  const decision = authorize(ctx, "ai.cloud", { confirmed: true });
  if (!decision.allowed) return { ok: false, message: decision.reason };
  if (!engineRepo.decideApproval(db, ctx.workspaceId, id, "approved", nowIso())) return { ok: false, message: "This request was already decided." };

  const payload = request.payload;
  let outcome: string;
  if (payload.kind === "engine_run") {
    const result = await runEngine(ctx.workspaceId, {
      trigger: "manual",
      slot: `approved:${id}`,
      focusPostId: typeof payload.focusPostId === "string" ? payload.focusPostId : null,
      cloudApproved: true,
    });
    outcome =
      result.status === "ran"
        ? `Done: the engine ran once with the cloud provider (${result.cards + result.actions} ${result.cards + result.actions === 1 ? "card" : "cards"}).`
        : `Approved, but it didn't run: ${"reason" in result ? result.reason : "waiting"}`;
  } else if (payload.kind === "policy_run" && typeof payload.policyId === "string") {
    const result = await runPolicy(ctx.workspaceId, payload.policyId, { cloudApproved: true, slot: `approved:${id}` });
    outcome = result.ok ? `Done: ${result.message}` : `Approved, but it didn't run: ${result.message}`;
  } else {
    outcome = "Approved, but there was nothing left to run.";
  }
  engineRepo.setApprovalOutcome(db, ctx.workspaceId, id, outcome);
  return { ok: true, message: outcome };
}

export function declineRequest(ctx: WorkspaceContext, id: string): ApprovalResult {
  if (ctx.actor.type !== "user") return { ok: false, message: "Only you can decline." };
  const db = getDb();
  if (!engineRepo.decideApproval(db, ctx.workspaceId, id, "declined", nowIso())) return { ok: false, message: "This request was already decided." };
  engineRepo.setApprovalOutcome(db, ctx.workspaceId, id, "Declined. Nothing left this machine.");
  return { ok: true, message: "Declined. Nothing left this machine." };
}
