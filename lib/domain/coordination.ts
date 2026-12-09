import { SPECIALIST_ROLES, type AgentRole } from "./agents";
import { TASK_LIMITS, TASK_PRIORITIES, type TaskPriority } from "./agent-tasks";
import { readString, type FieldErrors, type FieldSource, type ValidationResult } from "./validation";

/**
 * Coordinations: a shared goal worked on by several agents.
 *
 *   draft → (coordinator proposes tasks) → proposed → (you approve) → active
 *         → (tasks run in bounded batches) → (coordinator reports) → completed
 *   draft | proposed | active → cancelled
 *
 * The coordinator never runs, spawns or approves anything itself. It only
 * returns a proposal; every step after that is triggered by a person.
 */

export const COORDINATION_STATUSES = ["draft", "proposed", "active", "completed", "cancelled"] as const;
export type CoordinationStatus = (typeof COORDINATION_STATUSES)[number];

export const coordinationStatusLabels: Record<CoordinationStatus, string> = {
  draft: "Draft",
  proposed: "Awaiting approval",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const COORDINATION_LIMITS = {
  goal: 2000,
  title: 120,
  maxTasks: 8,
  maxDependencies: 4,
} as const;

export type Coordination = {
  id: string;
  workspaceId: string;
  title: string;
  goal: string;
  coordinatorAgentId: string | null;
  coordinatorName: string | null;
  projectId: string | null;
  projectName: string | null;
  objectiveId: string | null;
  objectiveTitle: string | null;
  status: CoordinationStatus;
  summary: string | null;
  report: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CoordinationSummary = Coordination & {
  taskCount: number;
  completedCount: number;
  failedCount: number;
};

export type CoordinationInput = {
  title: string;
  goal: string;
  coordinatorAgentId: string;
  projectId: string | null;
  objectiveId: string | null;
};

export const COORDINATION_FIELDS = ["title", "goal", "coordinatorAgentId", "projectId", "objectiveId"] as const;
export type CoordinationField = (typeof COORDINATION_FIELDS)[number];

export function validateCoordinationInput(
  source: FieldSource,
): ValidationResult<CoordinationInput, CoordinationField> {
  const title = readString(source, "title");
  const goal = readString(source, "goal");
  const coordinatorAgentId = readString(source, "coordinatorAgentId");
  const fieldErrors: FieldErrors<CoordinationField> = {};

  if (!title) fieldErrors.title = "Give the coordination a title.";
  else if (title.length > COORDINATION_LIMITS.title)
    fieldErrors.title = `Keep the title under ${COORDINATION_LIMITS.title} characters.`;
  if (!goal) fieldErrors.goal = "Describe the shared goal.";
  else if (goal.length > COORDINATION_LIMITS.goal)
    fieldErrors.goal = `Keep the goal under ${COORDINATION_LIMITS.goal.toLocaleString("en")} characters.`;
  if (!coordinatorAgentId) fieldErrors.coordinatorAgentId = "Choose a coordinator agent.";

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return {
    ok: true,
    data: {
      title,
      goal,
      coordinatorAgentId,
      projectId: readString(source, "projectId") || null,
      objectiveId: readString(source, "objectiveId") || null,
    },
  };
}

/* ---------- coordinator proposal (untrusted model output) ---------- */

export type ProposedTask = {
  ref: string;
  title: string;
  description: string;
  role: AgentRole;
  priority: TaskPriority;
  /** Refs of earlier tasks in the proposal. */
  dependsOn: string[];
};

export type CoordinationProposal = { summary: string; tasks: ProposedTask[] };

export const PROPOSAL_JSON_SHAPE = `{
  "summary": "one or two sentences on the approach",
  "tasks": [
    {
      "ref": "t1",
      "title": "short task title",
      "description": "exactly what the specialist should produce",
      "role": ${SPECIALIST_ROLES.map((r) => `"${r}"`).join(" | ")},
      "priority": "low" | "medium" | "high" | "urgent",
      "depends_on": ["refs of earlier tasks whose results this task needs"]
    }
  ]
}`;

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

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
 * Validates a coordinator's proposal. Dependencies may only point to
 * earlier tasks, which makes cycles impossible; anything else is dropped.
 */
export function parseCoordinationProposal(
  raw: string,
): { ok: true; proposal: CoordinationProposal; notes: string[] } | { ok: false; reason: string } {
  const data = extractJson(raw);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, reason: "The coordinator's response was not a JSON object." };
  }
  const record = data as Record<string, unknown>;
  const rawTasks = Array.isArray(record.tasks) ? record.tasks : [];
  const notes: string[] = [];
  if (rawTasks.length > COORDINATION_LIMITS.maxTasks) {
    notes.push(`The coordinator proposed ${rawTasks.length} tasks; only the first ${COORDINATION_LIMITS.maxTasks} were kept.`);
  }

  const tasks: ProposedTask[] = [];
  const seen = new Set<string>();
  rawTasks.slice(0, COORDINATION_LIMITS.maxTasks).forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const t = item as Record<string, unknown>;
    const title = clip(t.title, TASK_LIMITS.title);
    const description = clip(t.description, TASK_LIMITS.description);
    if (!title || !description) return;
    let ref = clip(t.ref, 20) || `t${index + 1}`;
    if (seen.has(ref)) ref = `t${index + 1}-${index}`;

    const role = (SPECIALIST_ROLES as readonly string[]).includes(String(t.role)) ? (t.role as AgentRole) : "planner";
    if (role !== t.role) notes.push(`“${title}” had an unknown role and was assigned to a planner.`);
    const priority = (TASK_PRIORITIES as readonly string[]).includes(String(t.priority))
      ? (t.priority as TaskPriority)
      : "medium";
    const rawDeps = Array.isArray(t.depends_on) ? t.depends_on.map(String) : [];
    const dependsOn = [...new Set(rawDeps.filter((dep) => seen.has(dep)))].slice(0, COORDINATION_LIMITS.maxDependencies);
    if (dependsOn.length < rawDeps.length) notes.push(`Some dependencies of “${title}” were invalid and removed.`);

    seen.add(ref);
    tasks.push({ ref, title, description, role, priority, dependsOn });
  });

  if (tasks.length === 0) return { ok: false, reason: "The proposal did not contain any usable tasks." };
  return {
    ok: true,
    proposal: { summary: clip(record.summary, 800) || "Proposed task breakdown", tasks },
    notes,
  };
}
