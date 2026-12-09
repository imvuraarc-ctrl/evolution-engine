"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import {
  OBJECTIVE_FIELDS,
  validateObjectiveInput,
  type ObjectiveField,
} from "@/lib/domain/objectives";
import { echoValues, type FieldErrors } from "@/lib/domain/validation";
import * as service from "@/server/services/objectives";
import { getWorkspaceContext } from "@/server/workspace-context";

const UNEXPECTED = "Something went wrong while saving. Please try again.";

function invalid(formData: FormData, fieldErrors: FieldErrors<ObjectiveField>): ActionState<ObjectiveField> {
  return {
    status: "error",
    message: "Please fix the highlighted fields.",
    fieldErrors,
    values: echoValues(formData, OBJECTIVE_FIELDS),
    nonce: Date.now(),
  };
}

function failure(message: string): ActionState<never> {
  return { status: "error", message, nonce: Date.now() };
}

export async function createObjectiveAction(
  _prev: ActionState<ObjectiveField>,
  formData: FormData,
): Promise<ActionState<ObjectiveField>> {
  const parsed = validateObjectiveInput(formData);
  if (!parsed.ok) return invalid(formData, parsed.fieldErrors);

  try {
    const ctx = await getWorkspaceContext();
    const result = service.createObjective(ctx, parsed.data);
    if (!result.ok) {
      return result.reason === "invalid"
        ? invalid(formData, result.fieldErrors)
        : failure("The project could not be found.");
    }
    revalidatePath("/", "layout");
    return {
      status: "success",
      message: `Objective “${result.value.title}” created.`,
      redirectTo: `/projects/${result.value.projectId}`,
      nonce: Date.now(),
    };
  } catch (error) {
    console.error("createObjectiveAction failed", error);
    return failure(UNEXPECTED);
  }
}

export async function updateObjectiveAction(
  objectiveId: string,
  returnTo: string,
  _prev: ActionState<ObjectiveField>,
  formData: FormData,
): Promise<ActionState<ObjectiveField>> {
  const parsed = validateObjectiveInput(formData);
  if (!parsed.ok) return invalid(formData, parsed.fieldErrors);

  try {
    const ctx = await getWorkspaceContext();
    const result = service.updateObjective(ctx, String(objectiveId), parsed.data);
    if (!result.ok) {
      return result.reason === "invalid"
        ? invalid(formData, result.fieldErrors)
        : failure("This objective no longer exists.");
    }
    revalidatePath("/", "layout");
    return {
      status: "success",
      message: "Objective saved.",
      redirectTo: safeReturnPath(returnTo, `/projects/${result.value.projectId}`),
      nonce: Date.now(),
    };
  } catch (error) {
    console.error("updateObjectiveAction failed", error);
    return failure(UNEXPECTED);
  }
}

export async function setObjectiveCompletionAction(
  objectiveId: string,
  completed: boolean,
): Promise<ActionState> {
  try {
    const ctx = await getWorkspaceContext();
    const result = service.setObjectiveCompletion(ctx, String(objectiveId), completed === true);
    if (!result.ok) return failure("This objective no longer exists.");
    revalidatePath("/", "layout");
    return {
      status: "success",
      message: completed
        ? `Completed “${result.value.title}”.`
        : `Reopened “${result.value.title}”.`,
      nonce: Date.now(),
    };
  } catch (error) {
    console.error("setObjectiveCompletionAction failed", error);
    return failure("The objective could not be updated. Please try again.");
  }
}

export async function deleteObjectiveAction(objectiveId: string): Promise<ActionState> {
  try {
    const ctx = await getWorkspaceContext();
    const result = service.deleteObjective(ctx, String(objectiveId));
    if (!result.ok) return failure("This objective was already deleted.");
    revalidatePath("/", "layout");
    return {
      status: "success",
      message: `Objective “${result.value.title}” deleted.`,
      nonce: Date.now(),
    };
  } catch (error) {
    console.error("deleteObjectiveAction failed", error);
    return failure("The objective could not be deleted. Please try again.");
  }
}

/** Only same-site, absolute paths may be used as redirect targets. */
function safeReturnPath(value: string, fallback: string): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : fallback;
}
