import {
  isIsoDate,
  isOneOf,
  readString,
  type FieldErrors,
  type FieldSource,
  type ValidationResult,
} from "./validation";

export const OBJECTIVE_STATUSES = ["not_started", "in_progress", "blocked", "completed"] as const;
export type ObjectiveStatus = (typeof OBJECTIVE_STATUSES)[number];

export const objectiveStatusLabels: Record<ObjectiveStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  blocked: "Blocked",
  completed: "Completed",
};

export const OBJECTIVE_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type ObjectivePriority = (typeof OBJECTIVE_PRIORITIES)[number];

export const objectivePriorityLabels: Record<ObjectivePriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const OBJECTIVE_LIMITS = { title: 160, description: 4000 } as const;

export type Objective = {
  id: string;
  workspaceId: string;
  projectId: string;
  title: string;
  description: string;
  status: ObjectiveStatus;
  priority: ObjectivePriority;
  deadline: string | null; // calendar date, YYYY-MM-DD
  completedAt: string | null; // ISO timestamp (UTC)
  createdAt: string;
  updatedAt: string;
};

/** An objective with its project's name, for cross-project lists. */
export type ObjectiveWithProject = Objective & { projectName: string };

export type ObjectiveInput = Pick<
  Objective,
  "projectId" | "title" | "description" | "status" | "priority" | "deadline"
>;

export const OBJECTIVE_FIELDS = [
  "projectId",
  "title",
  "description",
  "status",
  "priority",
  "deadline",
] as const;
export type ObjectiveField = (typeof OBJECTIVE_FIELDS)[number];

export function validateObjectiveInput(
  source: FieldSource,
): ValidationResult<ObjectiveInput, ObjectiveField> {
  const projectId = readString(source, "projectId");
  const title = readString(source, "title");
  const description = readString(source, "description");
  const status = readString(source, "status") || "not_started";
  const priority = readString(source, "priority") || "medium";
  const deadline = readString(source, "deadline");
  const fieldErrors: FieldErrors<ObjectiveField> = {};

  if (!projectId) fieldErrors.projectId = "Choose the project this objective belongs to.";

  if (!title) fieldErrors.title = "Give the objective a title.";
  else if (title.length > OBJECTIVE_LIMITS.title)
    fieldErrors.title = `Keep the title under ${OBJECTIVE_LIMITS.title} characters.`;

  if (description.length > OBJECTIVE_LIMITS.description)
    fieldErrors.description = `Keep the description under ${OBJECTIVE_LIMITS.description} characters.`;

  if (!isOneOf(OBJECTIVE_STATUSES, status)) fieldErrors.status = "Choose a valid status.";
  if (!isOneOf(OBJECTIVE_PRIORITIES, priority)) fieldErrors.priority = "Choose a valid priority.";
  if (deadline && !isIsoDate(deadline)) fieldErrors.deadline = "Enter a valid date.";

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return {
    ok: true,
    data: {
      projectId,
      title,
      description,
      status: status as ObjectiveStatus,
      priority: priority as ObjectivePriority,
      deadline: deadline || null,
    },
  };
}

const priorityRank: Record<ObjectivePriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/** Open work first, then by deadline (soonest first), then by priority. */
export function compareObjectives(a: Objective, b: Objective): number {
  const aDone = a.status === "completed" ? 1 : 0;
  const bDone = b.status === "completed" ? 1 : 0;
  if (aDone !== bDone) return aDone - bDone;
  if (a.deadline !== b.deadline) {
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return a.deadline < b.deadline ? -1 : 1;
  }
  if (a.priority !== b.priority) return priorityRank[a.priority] - priorityRank[b.priority];
  return a.createdAt < b.createdAt ? 1 : -1;
}
