"use client";

import Link from "next/link";
import { useActionState, useId, useRef } from "react";
import { useActionFeedback } from "@/components/feedback/use-action-feedback";
import { SelectField, TextAreaField, TextField, toOptions } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { buttonStyles } from "@/components/ui/button";
import { formKey, idleState, type ActionState } from "@/lib/action-state";
import {
  PROJECT_LIMITS,
  PROJECT_STATUSES,
  projectStatusLabels,
  type ProjectField,
  type ProjectInput,
} from "@/lib/domain/projects";

type ProjectFormProps = {
  action: (state: ActionState<ProjectField>, formData: FormData) => Promise<ActionState<ProjectField>>;
  initial?: ProjectInput;
  submitLabel: string;
  pendingLabel: string;
  cancelHref: string;
};

const statusOptions = toOptions(projectStatusLabels, PROJECT_STATUSES);

export function ProjectForm({ action, initial, submitLabel, pendingLabel, cancelHref }: ProjectFormProps) {
  const [state, formAction] = useActionState<ActionState<ProjectField>, FormData>(action, idleState);
  const formRef = useRef<HTMLFormElement>(null);
  // Unique ids: Next.js may keep a previously visited form mounted (hidden),
  // so fixed ids could collide and break label associations.
  const uid = useId();
  useActionFeedback(state, formRef);

  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};
  // After a failed submit React resets the form; re-fill it from the echoed values.
  const values = state.status === "error" ? state.values : undefined;
  const value = (field: ProjectField) => values?.[field] ?? initial?.[field] ?? "";

  return (
    <form key={formKey(state)} ref={formRef} action={formAction} noValidate className="space-y-5">
      <TextField
        id={`${uid}-name`}
        name="name"
        label="Name"
        required
        maxLength={PROJECT_LIMITS.name}
        autoComplete="off"
        placeholder="e.g. Studio booking system"
        defaultValue={value("name")}
        error={errors.name}
      />
      <TextAreaField
        id={`${uid}-description`}
        name="description"
        label="Description"
        optional
        maxLength={PROJECT_LIMITS.description}
        placeholder="What is this project for, and what does success look like?"
        defaultValue={value("description")}
        error={errors.description}
      />
      <SelectField
        id={`${uid}-status`}
        name="status"
        label="Status"
        options={statusOptions}
        defaultValue={value("status") || "active"}
        error={errors.status}
      />
      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={buttonStyles("secondary")}>
          Cancel
        </Link>
        <SubmitButton pendingLabel={pendingLabel}>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
