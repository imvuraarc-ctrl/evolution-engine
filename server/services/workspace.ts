import "server-only";
import { io } from "next/cache";
import { compareObjectives } from "@/lib/domain/objectives";
import { todayCalendarDate } from "@/lib/format";
import { getDb } from "../db/connection";
import { listActivity } from "../repositories/activity";
import { listObjectives } from "../repositories/objectives";
import { listProjects } from "../repositories/projects";
import type { WorkspaceContext } from "../workspace-context";

/** Everything the Overview page needs, read in one pass. */
export async function getWorkspaceOverview(ctx: WorkspaceContext) {
  await io();
  const db = getDb();
  const projects = listProjects(db, ctx.workspaceId);
  const objectives = listObjectives(db, ctx.workspaceId).sort(compareObjectives);
  const today = todayCalendarDate();

  const open = objectives.filter((o) => o.status !== "completed");
  return {
    stats: {
      activeProjects: projects.filter((p) => p.status === "active").length,
      totalProjects: projects.length,
      openObjectives: open.length,
      completedObjectives: objectives.length - open.length,
      overdueObjectives: open.filter((o) => o.deadline !== null && o.deadline < today).length,
    },
    upNext: open.slice(0, 5),
    recentProjects: projects.slice(0, 3),
    today,
  };
}

export async function getActivityFeed(ctx: WorkspaceContext, limit = 100) {
  await io();
  return listActivity(getDb(), ctx.workspaceId, limit);
}
