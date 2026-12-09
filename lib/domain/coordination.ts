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
  /** Hard ceiling for any coordination's task limit. */
  maxTasks: 8,
  /** Smallest task limit a person can choose. */
  minTasks: 1,
  /** Pre-selected limit for new coordinations: small local models do best with short plans. */
  defaultTaskLimit: 3,
  maxDependencies: 4,
} as const;

/** The task limits a person can choose: 1 to 8. */
export const TASK_LIMIT_OPTIONS = Array.from(
  { length: COORDINATION_LIMITS.maxTasks - COORDINATION_LIMITS.minTasks + 1 },
  (_, i) => COORDINATION_LIMITS.minTasks + i,
);

export function isValidTaskLimit(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= COORDINATION_LIMITS.minTasks &&
    value <= COORDINATION_LIMITS.maxTasks
  );
}

/** Reads a task limit typed or chosen in a form ("3"); anything that is not a whole number from 1 to 8 is null. */
export function parseTaskLimit(raw: string): number | null {
  if (!/^\d{1,2}$/.test(raw)) return null;
  const value = Number(raw);
  return isValidTaskLimit(value) ? value : null;
}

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
  /** Most tasks the coordinator may propose (1–8), chosen when the coordination is created. */
  maxTasks: number;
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
  maxTasks: number;
};

export const COORDINATION_FIELDS = ["title", "goal", "coordinatorAgentId", "projectId", "objectiveId", "maxTasks"] as const;
export type CoordinationField = (typeof COORDINATION_FIELDS)[number];

export function validateCoordinationInput(
  source: FieldSource,
): ValidationResult<CoordinationInput, CoordinationField> {
  const title = readString(source, "title");
  const goal = readString(source, "goal");
  const coordinatorAgentId = readString(source, "coordinatorAgentId");
  const maxTasks = parseTaskLimit(readString(source, "maxTasks"));
  const fieldErrors: FieldErrors<CoordinationField> = {};

  if (!title) fieldErrors.title = "Give the coordination a title.";
  else if (title.length > COORDINATION_LIMITS.title)
    fieldErrors.title = `Keep the title under ${COORDINATION_LIMITS.title} characters.`;
  if (!goal) fieldErrors.goal = "Describe the shared goal.";
  else if (goal.length > COORDINATION_LIMITS.goal)
    fieldErrors.goal = `Keep the goal under ${COORDINATION_LIMITS.goal.toLocaleString("en")} characters.`;
  if (!coordinatorAgentId) fieldErrors.coordinatorAgentId = "Choose a coordinator agent.";
  if (maxTasks === null)
    fieldErrors.maxTasks = `Choose a task limit from ${COORDINATION_LIMITS.minTasks} to ${COORDINATION_LIMITS.maxTasks}.`;

  if (Object.keys(fieldErrors).length > 0 || maxTasks === null) return { ok: false, fieldErrors };
  return {
    ok: true,
    data: {
      title,
      goal,
      coordinatorAgentId,
      projectId: readString(source, "projectId") || null,
      objectiveId: readString(source, "objectiveId") || null,
      maxTasks,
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
 *
 * A proposal with more tasks than the coordination's limit is rejected
 * whole rather than cut down: dropping the tail could silently remove the
 * step that ties the plan together. Every task the model returned counts,
 * including ones later discarded as incomplete.
 */
export function parseCoordinationProposal(
  raw: string,
  maxTasks: number = COORDINATION_LIMITS.maxTasks,
): { ok: true; proposal: CoordinationProposal; notes: string[] } | { ok: false; reason: string } {
  // Never looser than the hard ceiling, whatever the caller passes.
  const limit = Math.min(
    COORDINATION_LIMITS.maxTasks,
    Math.max(COORDINATION_LIMITS.minTasks, Math.floor(Number.isFinite(maxTasks) ? maxTasks : COORDINATION_LIMITS.maxTasks)),
  );
  const data = extractJson(raw);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, reason: "The coordinator's response was not a JSON object." };
  }
  const record = data as Record<string, unknown>;
  const rawTasks = Array.isArray(record.tasks) ? record.tasks : [];
  if (rawTasks.length > limit) {
    return {
      ok: false,
      reason: `The coordinator proposed ${rawTasks.length} tasks; this coordination allows at most ${limit}. Nothing was created. Propose again, or start a new coordination with a higher limit.`,
    };
  }
  const notes: string[] = [];

  const tasks: ProposedTask[] = [];
  const seen = new Set<string>();
  rawTasks.forEach((item, index) => {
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
