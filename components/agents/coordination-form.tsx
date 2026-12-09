"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { useActionFeedback } from "@/components/feedback/use-action-feedback";
import { SelectField, TextAreaField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { buttonStyles } from "@/components/ui/button";
import { formKey, idleState, type ActionState } from "@/lib/action-state";
import {
  COORDINATION_LIMITS,
  parseTaskLimit,
  TASK_LIMIT_OPTIONS,
  type CoordinationField,
} from "@/lib/domain/coordination";
import type { ObjectiveOption, ProjectOption } from "./task-form";

type CoordinationFormProps = {
  action: (state: ActionState<CoordinationField>, formData: FormData) => Promise<ActionState<CoordinationField>>;
  coordinators: { id: string; name: string }[];
  projects: ProjectOption[];
  objectives: ObjectiveOption[];
};

export function CoordinationForm({ action, coordinators, projects, objectives }: CoordinationFormProps) {
  const [state, formAction] = useActionState<ActionState<CoordinationField>, FormData>(action, idleState);
  const formRef = useRef<HTMLFormElement>(null);
  const uid = useId();
  useActionFeedback(state, formRef);

  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};
  const values = state.status === "error" ? state.values : undefined;
  const [projectId, setProjectId] = useState(values?.projectId ?? "");
  const visibleObjectives = projectId ? objectives.filter((o) => o.projectId === projectId) : objectives;

  return (
    <form key={formKey(state)} ref={formRef} action={formAction} noValidate className="space-y-5">
      <TextField
        id={`${uid}-title`}
        name="title"
        label="Title"
        required
        maxLength={COORDINATION_LIMITS.title}
        autoComplete="off"
        placeholder="e.g. Newsletter launch"
        defaultValue={values?.title ?? ""}
        error={errors.title}
      />
      <TextAreaField
        id={`${uid}-goal`}
        name="goal"
        label="Shared goal"
        required
        rows={4}
        maxLength={COORDINATION_LIMITS.goal}
        placeholder="Describe the outcome the agents should work towards together."
        defaultValue={values?.goal ?? ""}
        error={errors.goal}
      />
      <div className="sm:max-w-sm">
        <SelectField
          id={`${uid}-max-tasks`}
          name="maxTasks"
          label="Maximum tasks"
          hint={`The coordinator may propose at most this many tasks. A larger plan is rejected, not cut down, and nothing is created. Small local models work best with ${COORDINATION_LIMITS.defaultTaskLimit} or fewer.`}
          options={TASK_LIMIT_OPTIONS.map((n) => ({
            value: String(n),
            label: `${n} task${n === 1 ? "" : "s"}${n === COORDINATION_LIMITS.defaultTaskLimit ? " (recommended)" : ""}`,
          }))}
          // A rejected value that is not an option falls back to the recommended limit, not to the first option.
          defaultValue={String(parseTaskLimit(values?.maxTasks ?? "") ?? COORDINATION_LIMITS.defaultTaskLimit)}
          error={errors.maxTasks}
        />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <SelectField
          id={`${uid}-coordinator`}
          name="coordinatorAgentId"
          label="Coordinator"
          options={coordinators.map((c) => ({ value: c.id, label: c.name }))}
          defaultValue={values?.coordinatorAgentId ?? coordinators[0]?.id ?? ""}
          error={errors.coordinatorAgentId}
        />
        <SelectField
          id={`${uid}-project`}
          name="projectId"
          label="Project"
          optional
          options={[{ value: "", label: "None" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]}
          defaultValue={projectId}
          onChange={(event) => setProjectId(event.target.value)}
          error={errors.projectId}
        />
        <SelectField
          id={`${uid}-objective`}
          name="objectiveId"
          label="Objective"
          optional
          options={[{ value: "", label: "None" }, ...visibleObjectives.map((o) => ({ value: o.id, label: o.title }))]}
          defaultValue={values?.objectiveId ?? ""}
          error={errors.objectiveId}
        />
      </div>
      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Link href="/agents/coordination" className={buttonStyles("secondary")}>
          Cancel
        </Link>
        <SubmitButton pendingLabel="Creating…">Create coordination</SubmitButton>
      </div>
    </form>
  );
}
