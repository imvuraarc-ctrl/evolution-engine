import "server-only";
import type { DatabaseSync } from "node:sqlite";
import {
  compareObjectives,
  objectivePriorityLabels,
  objectiveStatusLabels,
  type ObjectiveWithProject,
} from "@/lib/domain/objectives";
import { projectStatusLabels } from "@/lib/domain/projects";
import { todayCalendarDate } from "@/lib/format";
import { listActivity } from "../repositories/activity";
import { listObjectives } from "../repositories/objectives";
import { listProjects } from "../repositories/projects";

/**
 * Structured context retrieval: a bounded, plain-text snapshot of the
 * workspace (projects, objectives, statuses, priorities, deadlines and
 * recent activity) sent with each AI request.
 *
 * This is deliberate, deterministic retrieval — not semantic search. There
 * are no embeddings or vector indexes; when a workspace outgrows the budget
 * below, older and lower-priority items are left out and the model is told so.
 */

const LIMITS = {
  projects: 25,
  objectives: 60,
  focusObjectives: 80,
  activity: 15,
  descriptionChars: 220,
} as const;

export type ContextSummary = {
  projects: number;
  objectives: number;
  activity: number;
  focusProjectName: string | null;
};

function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function objectiveLine(o: ObjectiveWithProject, today: string, withProject: boolean): string {
  const facts = [objectiveStatusLabels[o.status], `${objectivePriorityLabels[o.priority]} priority`];
  if (o.deadline) facts.push(`due ${o.deadline}${o.status !== "completed" && o.deadline < today ? " (OVERDUE)" : ""}`);
  const where = withProject ? ` — project: ${o.projectName}` : "";
  const detail = o.description ? `: ${clip(o.description, LIMITS.descriptionChars)}` : "";
  return `- ${o.title} [${facts.join(", ")}]${where}${detail}`;
}

export function buildWorkspaceContext(
  db: DatabaseSync,
  workspaceId: string,
  focusProjectId: string | null,
): { text: string; summary: ContextSummary } {
  const today = todayCalendarDate();
  const projects = listProjects(db, workspaceId);
  const objectives = listObjectives(db, workspaceId).sort(compareObjectives);
  const activity = listActivity(db, workspaceId, LIMITS.activity);
  const focus = focusProjectId ? projects.find((p) => p.id === focusProjectId) ?? null : null;

  const lines: string[] = [`Today's date: ${today}`, ""];

  if (focus) {
    lines.push(
      `## Focus project: ${focus.name} [${projectStatusLabels[focus.status]}]`,
      focus.description ? clip(focus.description, 600) : "(no description)",
      "",
      "### Objectives in this project",
    );
    const focusObjectives = objectives.filter((o) => o.projectId === focus.id);
    if (focusObjectives.length === 0) lines.push("(none yet)");
    for (const o of focusObjectives.slice(0, LIMITS.focusObjectives)) lines.push(objectiveLine(o, today, false));
    lines.push("");
  }

  lines.push(`## Projects (${projects.length})`);
  if (projects.length === 0) lines.push("(no projects yet)");
  for (const p of projects.slice(0, LIMITS.projects)) {
    const counts = `${p.objectiveCount - p.completedObjectiveCount} open / ${p.completedObjectiveCount} completed objectives`;
    const description = p.description ? ` — ${clip(p.description, LIMITS.descriptionChars)}` : "";
    lines.push(`- ${p.name} [${projectStatusLabels[p.status]}; ${counts}]${description}`);
  }
  if (projects.length > LIMITS.projects) lines.push(`(…and ${projects.length - LIMITS.projects} more projects not shown)`);
  lines.push("");

  const others = focus ? objectives.filter((o) => o.projectId !== focus.id) : objectives;
  lines.push(focus ? `## Objectives in other projects (${others.length})` : `## Objectives (${others.length})`);
  if (others.length === 0) lines.push("(none)");
  for (const o of others.slice(0, LIMITS.objectives)) lines.push(objectiveLine(o, today, true));
  if (others.length > LIMITS.objectives) lines.push(`(…and ${others.length - LIMITS.objectives} more objectives not shown)`);
  lines.push("");

  lines.push(`## Recent activity (latest ${activity.length})`);
  if (activity.length === 0) lines.push("(none)");
  for (const event of activity) lines.push(`- ${event.createdAt.slice(0, 10)}: ${event.summary}`);

  return {
    text: lines.join("\n"),
    summary: {
      projects: projects.length,
      objectives: objectives.length,
      activity: activity.length,
      focusProjectName: focus?.name ?? null,
    },
  };
}
