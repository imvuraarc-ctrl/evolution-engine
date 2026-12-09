import "server-only";
import { io } from "next/cache";
import { projectStatusLabels, type Project, type ProjectInput } from "@/lib/domain/projects";
import { getDb, transaction } from "../db/connection";
import { recordActivity } from "../repositories/activity";
import * as projects from "../repositories/projects";
import type { WorkspaceContext } from "../workspace-context";
import { nowIso, type ServiceResult } from "./result";

/**
 * Business rules for projects. UI code calls these functions, never SQL.
 * Reads call `io()` so Next.js renders them per request (not at build).
 */

export async function listProjects(ctx: WorkspaceContext) {
  await io();
  return projects.listProjects(getDb(), ctx.workspaceId);
}

export async function getProject(ctx: WorkspaceContext, id: string) {
  await io();
  return projects.findProject(getDb(), ctx.workspaceId, id);
}

export function createProject(ctx: WorkspaceContext, input: ProjectInput): Project {
  return transaction((db) => {
    const now = nowIso();
    const project = projects.insertProject(db, ctx.workspaceId, input, now);
    recordActivity(db, {
      workspaceId: ctx.workspaceId,
      entityType: "project",
      entityId: project.id,
      action: "created",
      summary: `Created project “${project.name}”`,
      createdAt: now,
    });
    return project;
  });
}

export function updateProject(
  ctx: WorkspaceContext,
  id: string,
  input: ProjectInput,
): ServiceResult<Project> {
  return transaction((db) => {
    const existing = projects.findProject(db, ctx.workspaceId, id);
    if (!existing) return { ok: false, reason: "not_found" };

    const now = nowIso();
    projects.updateProject(db, ctx.workspaceId, id, input, now);

    const changes: string[] = [];
    if (existing.name !== input.name) changes.push(`renamed from “${existing.name}”`);
    if (existing.status !== input.status)
      changes.push(`status set to ${projectStatusLabels[input.status]}`);
    if (existing.description !== input.description) changes.push("description updated");

    recordActivity(db, {
      workspaceId: ctx.workspaceId,
      entityType: "project",
      entityId: id,
      action: "updated",
      summary: `Updated project “${input.name}”${changes.length ? ` — ${changes.join(", ")}` : ""}`,
      createdAt: now,
    });
    return { ok: true, value: { ...existing, ...input, updatedAt: now } };
  });
}

export function deleteProject(
  ctx: WorkspaceContext,
  id: string,
): ServiceResult<{ name: string; objectiveCount: number }> {
  return transaction((db) => {
    const existing = projects.findProject(db, ctx.workspaceId, id);
    if (!existing) return { ok: false, reason: "not_found" };

    projects.deleteProject(db, ctx.workspaceId, id);
    const count = existing.objectiveCount;
    recordActivity(db, {
      workspaceId: ctx.workspaceId,
      entityType: "project",
      entityId: id,
      action: "deleted",
      summary: `Deleted project “${existing.name}”${
        count ? ` and its ${count} objective${count === 1 ? "" : "s"}` : ""
      }`,
      createdAt: nowIso(),
    });
    return { ok: true, value: { name: existing.name, objectiveCount: count } };
  });
}
