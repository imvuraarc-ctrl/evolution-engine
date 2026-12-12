import "server-only";
import { io } from "next/cache";
import {
  compareObjectives,
  type Objective,
  type ObjectiveField,
  type ObjectiveInput,
} from "@/lib/domain/objectives";
import { getDb, transaction } from "../db/connection";
import { recordActivity } from "../repositories/activity";
import * as objectives from "../repositories/objectives";
import { findProject, touchProject } from "../repositories/projects";
import type { WorkspaceContext } from "../workspace-context";
import { nowIso, type ServiceResult } from "./result";

export async function listObjectives(ctx: WorkspaceContext, options: { projectId?: string } = {}) {
  await io();
  return objectives.listObjectives(getDb(), ctx.workspaceId, options).sort(compareObjectives);
}

export async function getObjective(ctx: WorkspaceContext, id: string) {
  await io();
  return objectives.findObjective(getDb(), ctx.workspaceId, id);
}

const projectMissing = {
  ok: false as const,
  reason: "invalid" as const,
  fieldErrors: { projectId: "That project no longer exists. Choose another." },
};

export function createObjective(
  ctx: WorkspaceContext,
  input: ObjectiveInput,
): ServiceResult<Objective, ObjectiveField> {
  return transaction((db) => {
    // The project must exist in *this* workspace — never trust a submitted id.
    if (!findProject(db, ctx.workspaceId, input.projectId)) return projectMissing;

    const now = nowIso();
    const objective = objectives.insertObjective(db, ctx.workspaceId, input, now);
    touchProject(db, ctx.workspaceId, input.projectId, now);
    recordActivity(db, {
      workspaceId: ctx.workspaceId,
      entityType: "objective",
      entityId: objective.id,
      action: "created",
      summary: `${ctx.actor.type === "engine" ? "The engine created" : "Created"} objective “${objective.title}”`,
      createdAt: now,
    });
    return { ok: true, value: objective };
  });
}

export function updateObjective(
  ctx: WorkspaceContext,
  id: string,
  input: ObjectiveInput,
): ServiceResult<Objective, ObjectiveField> {
  return transaction((db) => {
    const existing = objectives.findObjective(db, ctx.workspaceId, id);
    if (!existing) return { ok: false, reason: "not_found" };
    if (!findProject(db, ctx.workspaceId, input.projectId)) return projectMissing;

    const now = nowIso();
    const isComplete = input.status === "completed";
    const wasComplete = existing.status === "completed";
    const completedAt = isComplete ? (existing.completedAt ?? now) : null;

    objectives.updateObjective(db, ctx.workspaceId, id, input, completedAt, now);
    touchProject(db, ctx.workspaceId, input.projectId, now);
    if (existing.projectId !== input.projectId) {
      touchProject(db, ctx.workspaceId, existing.projectId, now);
    }

    const action = isComplete && !wasComplete ? "completed" : !isComplete && wasComplete ? "reopened" : "updated";
    const verb = { completed: "Completed", reopened: "Reopened", updated: "Updated" }[action];
    recordActivity(db, {
      workspaceId: ctx.workspaceId,
      entityType: "objective",
      entityId: id,
      action,
      summary: `${verb} objective “${input.title}”`,
      createdAt: now,
    });
    return { ok: true, value: { ...existing, ...input, completedAt, updatedAt: now } };
  });
}

/** Quick complete / reopen without opening the edit form. */
export function setObjectiveCompletion(
  ctx: WorkspaceContext,
  id: string,
  completed: boolean,
): ServiceResult<Objective, ObjectiveField> {
  const existing = objectives.findObjective(getDb(), ctx.workspaceId, id);
  if (!existing) return { ok: false, reason: "not_found" };
  return updateObjective(ctx, id, {
    projectId: existing.projectId,
    title: existing.title,
    description: existing.description,
    priority: existing.priority,
    deadline: existing.deadline,
    status: completed ? "completed" : existing.status === "completed" ? "in_progress" : existing.status,
  });
}

export function deleteObjective(
  ctx: WorkspaceContext,
  id: string,
): ServiceResult<{ title: string; projectId: string }> {
  return transaction((db) => {
    const existing = objectives.findObjective(db, ctx.workspaceId, id);
    if (!existing) return { ok: false, reason: "not_found" };

    const now = nowIso();
    objectives.deleteObjective(db, ctx.workspaceId, id);
    touchProject(db, ctx.workspaceId, existing.projectId, now);
    recordActivity(db, {
      workspaceId: ctx.workspaceId,
      entityType: "objective",
      entityId: id,
      action: "deleted",
      summary: `Deleted objective “${existing.title}”`,
      createdAt: now,
    });
    return { ok: true, value: { title: existing.title, projectId: existing.projectId } };
  });
}
