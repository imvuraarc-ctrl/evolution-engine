"use client";

import Link from "next/link";
import { useActionState, useId, useRef } from "react";
import { useActionFeedback } from "@/components/feedback/use-action-feedback";
import { SelectField, TextAreaField, TextField, toOptions } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { buttonStyles } from "@/components/ui/button";
import { formKey, idleState, type ActionState } from "@/lib/action-state";
import {
  OBJECTIVE_LIMITS,
  OBJECTIVE_PRIORITIES,
  OBJECTIVE_STATUSES,
  objectivePriorityLabels,
  objectiveStatusLabels,
  type ObjectiveField,
} from "@/lib/domain/objectives";

type ObjectiveFormProps = {
  action: (
    state: ActionState<ObjectiveField>,
    formData: FormData,
  ) => Promise<ActionState<ObjectiveField>>;
  projects: { id: string; name: string }[];
  initial?: Partial<Record<ObjectiveField, string>>;
  submitLabel: string;
  pendingLabel: string;
  cancelHref: string;
};

const statusOptions = toOptions(objectiveStatusLabels, OBJECTIVE_STATUSES);
const priorityOptions = toOptions(objectivePriorityLabels, OBJECTIVE_PRIORITIES);

export function ObjectiveForm({
  action,
  projects,
  initial,
  submitLabel,
  pendingLabel,
  cancelHref,
}: ObjectiveFormProps) {
  const [state, formAction] = useActionState<ActionState<ObjectiveField>, FormData>(
    action,
    idleState,
  );
  const formRef = useRef<HTMLFormElement>(null);
  // Unique ids: Next.js may keep a previously visited form mounted (hidden),
  // so fixed ids could collide and break label associations.
  const uid = useId();
  useActionFeedback(state, formRef);

  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};
  const values = state.status === "error" ? state.values : undefined;
  const value = (field: ObjectiveField) => values?.[field] ?? initial?.[field] ?? "";

  const projectOptions = [
    { value: "", label: "Choose a project…" },
    ...projects.map((project) => ({ value: project.id, label: project.name })),
  ];

  return (
    <form key={formKey(state)} ref={formRef} action={formAction} noValidate className="space-y-5">
      <TextField
        id={`${uid}-title`}
        name="title"
        label="Title"
        required
        maxLength={OBJECTIVE_LIMITS.title}
        autoComplete="off"
        placeholder="e.g. Launch the online booking page"
        defaultValue={value("title")}
        error={errors.title}
      />
      <TextAreaField
        id={`${uid}-description`}
        name="description"
        label="Description"
        optional
        maxLength={OBJECTIVE_LIMITS.description}
        placeholder="Describe the outcome you want and how you will know it is done."
        defaultValue={value("description")}
        error={errors.description}
      />
      <SelectField
        id={`${uid}-project`}
        name="projectId"
        label="Project"
        required
        options={projectOptions}
        defaultValue={value("projectId")}
        error={errors.projectId}
      />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <SelectField
          id={`${uid}-status`}
          name="status"
          label="Status"
          options={statusOptions}
          defaultValue={value("status") || "not_started"}
          error={errors.status}
        />
        <SelectField
          id={`${uid}-priority`}
          name="priority"
          label="Priority"
          options={priorityOptions}
          defaultValue={value("priority") || "medium"}
          error={errors.priority}
        />
        <TextField
          id={`${uid}-deadline`}
          name="deadline"
          type="date"
          label="Deadline"
          optional
          defaultValue={value("deadline")}
          error={errors.deadline}
        />
      </div>
      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={buttonStyles("secondary")}>
          Cancel
        </Link>
        <SubmitButton pendingLabel={pendingLabel}>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
