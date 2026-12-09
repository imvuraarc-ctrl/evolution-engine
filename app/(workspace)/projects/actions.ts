"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { PROJECT_FIELDS, validateProjectInput, type ProjectField } from "@/lib/domain/projects";
import { echoValues } from "@/lib/domain/validation";
import * as service from "@/server/services/projects";
import { getWorkspaceContext } from "@/server/workspace-context";

/*
 * Server Actions are public endpoints: every input is validated here and
 * every write goes through the service layer, scoped to the caller's
 * workspace. Unexpected errors are logged on the server and reported to the
 * user generically, without internal details.
 */

const UNEXPECTED = "Something went wrong while saving. Please try again.";

function invalid(
  formData: FormData,
  fieldErrors: Partial<Record<ProjectField, string>>,
): ActionState<ProjectField> {
  return {
    status: "error",
    message: "Please fix the highlighted fields.",
    fieldErrors,
    values: echoValues(formData, PROJECT_FIELDS),
    nonce: Date.now(),
  };
}

function failure(message: string): ActionState<never> {
  return { status: "error", message, nonce: Date.now() };
}

export async function createProjectAction(
  _prev: ActionState<ProjectField>,
  formData: FormData,
): Promise<ActionState<ProjectField>> {
  const parsed = validateProjectInput(formData);
  if (!parsed.ok) return invalid(formData, parsed.fieldErrors);

  try {
    const ctx = await getWorkspaceContext();
    const project = service.createProject(ctx, parsed.data);
    revalidatePath("/", "layout");
    return {
      status: "success",
      message: `Project “${project.name}” created.`,
      redirectTo: `/projects/${project.id}`,
      nonce: Date.now(),
    };
  } catch (error) {
    console.error("createProjectAction failed", error);
    return failure(UNEXPECTED);
  }
}

export async function updateProjectAction(
  projectId: string,
  _prev: ActionState<ProjectField>,
  formData: FormData,
): Promise<ActionState<ProjectField>> {
  const parsed = validateProjectInput(formData);
  if (!parsed.ok) return invalid(formData, parsed.fieldErrors);

  try {
    const ctx = await getWorkspaceContext();
    const result = service.updateProject(ctx, String(projectId), parsed.data);
    if (!result.ok) return failure("This project no longer exists.");
    revalidatePath("/", "layout");
    return {
      status: "success",
      message: "Project saved.",
      redirectTo: `/projects/${projectId}`,
      nonce: Date.now(),
    };
  } catch (error) {
    console.error("updateProjectAction failed", error);
    return failure(UNEXPECTED);
  }
}

export async function deleteProjectAction(projectId: string): Promise<ActionState> {
  try {
    const ctx = await getWorkspaceContext();
    const result = service.deleteProject(ctx, String(projectId));
    if (!result.ok) return failure("This project was already deleted.");
    revalidatePath("/", "layout");
    return {
      status: "success",
      message: `Project “${result.value.name}” deleted.`,
      redirectTo: "/projects",
      nonce: Date.now(),
    };
  } catch (error) {
    console.error("deleteProjectAction failed", error);
    return failure("The project could not be deleted. Please try again.");
  }
}
