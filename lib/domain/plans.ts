import { OBJECTIVE_LIMITS, OBJECTIVE_PRIORITIES, type ObjectivePriority } from "./objectives";
import { isIsoDate } from "./validation";

/**
 * A plan is a *proposal*: structured objectives and tasks suggested by a
 * model. Nothing in a plan executes by itself — applying it requires an
 * explicit user confirmation (a protected action).
 */

export type PlanTask = { title: string; description: string };

export type PlanObjective = {
  title: string;
  description: string;
  priority: ObjectivePriority;
  deadline: string | null;
  tasks: PlanTask[];
};

export type Plan = {
  summary: string;
  objectives: PlanObjective[];
  assumptions: string[];
  risks: string[];
};

export type PlanStatus = "proposed" | "accepted" | "dismissed";

export type PlanProposal = {
  id: string;
  conversationId: string;
  messageId: string;
  status: PlanStatus;
  plan: Plan;
  acceptedProjectId: string | null;
  acceptedProjectName: string | null;
  createdAt: string;
};

export const PLAN_LIMITS = {
  objectives: 8,
  tasksPerObjective: 10,
  notes: 6,
  summary: 600,
  taskTitle: 160,
  taskDescription: 500,
  note: 300,
} as const;

/** The JSON shape models are asked to produce (also shown in the prompt). */
export const PLAN_JSON_SHAPE = `{
  "summary": "one or two sentences describing the plan",
  "objectives": [
    {
      "title": "short outcome-focused title",
      "description": "what done looks like",
      "priority": "low" | "medium" | "high" | "urgent",
      "deadline": "YYYY-MM-DD" | null,
      "tasks": [{ "title": "concrete step", "description": "optional detail" }]
    }
  ],
  "assumptions": ["assumption you made"],
  "risks": ["risk or open question"]
}`;

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function notes(value: unknown): string[] {
  return (Array.isArray(value) ? value : [])
    .map((item) => text(item, PLAN_LIMITS.note))
    .filter(Boolean)
    .slice(0, PLAN_LIMITS.notes);
}

/** Pulls the JSON object out of a model reply (tolerates code fences or stray prose). */
function extractJson(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * Validates untrusted model output into a Plan. Over-long text is trimmed;
 * structural problems (no objectives, missing titles) reject the plan.
 */
export function parsePlan(raw: string): { ok: true; plan: Plan } | { ok: false; reason: string } {
  const data = extractJson(raw);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, reason: "The response was not a JSON object." };
  }
  const record = data as Record<string, unknown>;
  const rawObjectives = Array.isArray(record.objectives) ? record.objectives : [];

  const objectives: PlanObjective[] = [];
  for (const item of rawObjectives.slice(0, PLAN_LIMITS.objectives)) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const title = text(o.title, OBJECTIVE_LIMITS.title);
    if (!title) continue;
    const priority = (OBJECTIVE_PRIORITIES as readonly string[]).includes(String(o.priority))
      ? (o.priority as ObjectivePriority)
      : "medium";
    const deadline = typeof o.deadline === "string" && isIsoDate(o.deadline) ? o.deadline : null;
    const tasks = (Array.isArray(o.tasks) ? o.tasks : [])
      .map((task) => {
        const t = (task && typeof task === "object" ? task : {}) as Record<string, unknown>;
        return {
          title: text(t.title, PLAN_LIMITS.taskTitle),
          description: text(t.description, PLAN_LIMITS.taskDescription),
        };
      })
      .filter((task) => task.title)
      .slice(0, PLAN_LIMITS.tasksPerObjective);
    objectives.push({
      title,
      description: text(o.description, 1500),
      priority,
      deadline,
      tasks,
    });
  }

  if (objectives.length === 0) {
    return { ok: false, reason: "The plan did not contain any usable objectives." };
  }

  return {
    ok: true,
    plan: {
      summary: text(record.summary, PLAN_LIMITS.summary) || "Proposed plan",
      objectives,
      assumptions: notes(record.assumptions),
      risks: notes(record.risks),
    },
  };
}

/** Objective description including the plan's tasks as a checklist. */
export function objectiveDescriptionFromPlan(objective: PlanObjective): string {
  const lines = [objective.description];
  if (objective.tasks.length) {
    lines.push("", "Tasks:");
    for (const task of objective.tasks) {
      lines.push(`- [ ] ${task.title}${task.description ? ` — ${task.description}` : ""}`);
    }
  }
  return lines.join("\n").trim().slice(0, OBJECTIVE_LIMITS.description);
}

/** Plain-text rendering used when a plan is part of the conversation history. */
export function planAsText(plan: Plan): string {
  const lines = [`Plan: ${plan.summary}`];
  plan.objectives.forEach((objective, index) => {
    lines.push(`${index + 1}. ${objective.title} (${objective.priority})`);
    for (const task of objective.tasks) lines.push(`   - ${task.title}`);
  });
  return lines.join("\n");
}
