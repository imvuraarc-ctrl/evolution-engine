import {
  isOneOf,
  readString,
  type FieldErrors,
  type FieldSource,
  type ValidationResult,
} from "./validation";

export const PROJECT_STATUSES = ["active", "on_hold", "completed", "archived"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const projectStatusLabels: Record<ProjectStatus, string> = {
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  archived: "Archived",
};

export const PROJECT_LIMITS = { name: 120, description: 2000 } as const;

export type Project = {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  status: ProjectStatus;
  createdAt: string; // ISO timestamp (UTC)
  updatedAt: string; // ISO timestamp (UTC)
};

/** A project with objective counts, for lists and dashboards. */
export type ProjectSummary = Project & {
  objectiveCount: number;
  completedObjectiveCount: number;
};

export type ProjectInput = Pick<Project, "name" | "description" | "status">;

export const PROJECT_FIELDS = ["name", "description", "status"] as const;
export type ProjectField = (typeof PROJECT_FIELDS)[number];

export function validateProjectInput(
  source: FieldSource,
): ValidationResult<ProjectInput, ProjectField> {
  const name = readString(source, "name");
  const description = readString(source, "description");
  const status = readString(source, "status") || "active";
  const fieldErrors: FieldErrors<ProjectField> = {};

  if (!name) fieldErrors.name = "Give the project a name.";
  else if (name.length > PROJECT_LIMITS.name)
    fieldErrors.name = `Keep the name under ${PROJECT_LIMITS.name} characters.`;

  if (description.length > PROJECT_LIMITS.description)
    fieldErrors.description = `Keep the description under ${PROJECT_LIMITS.description} characters.`;

  if (!isOneOf(PROJECT_STATUSES, status)) fieldErrors.status = "Choose a valid status.";

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return { ok: true, data: { name, description, status: status as ProjectStatus } };
}
