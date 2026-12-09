"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { useActionFeedback } from "@/components/feedback/use-action-feedback";
import { SelectField, TextAreaField, TextField, toOptions } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { buttonStyles } from "@/components/ui/button";
import { formKey, idleState, type ActionState } from "@/lib/action-state";
import { TASK_LIMITS, TASK_PRIORITIES, type TaskField } from "@/lib/domain/agent-tasks";
import { ROLE_DEFINITIONS, type AgentRole, type AgentStatus } from "@/lib/domain/agents";
import { objectivePriorityLabels } from "@/lib/domain/objectives";

export type AgentOption = { id: string; name: string; role: AgentRole; status: AgentStatus };
export type ProjectOption = { id: string; name: string };
export type ObjectiveOption = { id: string; title: string; projectId: string };

type TaskFormProps = {
  action: (state: ActionState<TaskField>, formData: FormData) => Promise<ActionState<TaskField>>;
  agents: AgentOption[];
  projects: ProjectOption[];
  objectives: ObjectiveOption[];
  initial?: Partial<Record<TaskField, string>>;
  cancelHref: string;
};

export function TaskForm({ action, agents, projects, objectives, initial, cancelHref }: TaskFormProps) {
  const [state, formAction] = useActionState<ActionState<TaskField>, FormData>(action, idleState);
  const formRef = useRef<HTMLFormElement>(null);
  const uid = useId();
  useActionFeedback(state, formRef);

  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};
  const values = state.status === "error" ? state.values : undefined;
  const value = (field: TaskField) => values?.[field] ?? initial?.[field] ?? "";
  const [projectId, setProjectId] = useState(value("projectId"));

  const agentOptions = [
    { value: "", label: "Unassigned" },
    ...agents.map((a) => ({
      value: a.id,
      label: `${a.name} · ${ROLE_DEFINITIONS[a.role].label}${a.status === "inactive" ? " (inactive)" : ""}`,
    })),
  ];
  const visibleObjectives = projectId ? objectives.filter((o) => o.projectId === projectId) : objectives;

  return (
    <form key={formKey(state)} ref={formRef} action={formAction} noValidate className="space-y-5">
      <TextField
        id={`${uid}-title`}
        name="title"
        label="Title"
        required
        maxLength={TASK_LIMITS.title}
        autoComplete="off"
        placeholder="e.g. Draft the onboarding email sequence"
        defaultValue={value("title")}
        error={errors.title}
      />
      <TextAreaField
        id={`${uid}-description`}
        name="description"
        label="What should the agent produce?"
        required
        rows={5}
        maxLength={TASK_LIMITS.description}
        placeholder="Describe the deliverable, constraints and anything the agent should consider."
        defaultValue={value("description")}
        error={errors.description}
      />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SelectField
          id={`${uid}-agent`}
          name="agentId"
          label="Assigned agent"
          options={agentOptions}
          defaultValue={value("agentId")}
          hint={agents.length ? "Inactive agents can be assigned but must be activated to run." : "Create an agent first to run this task."}
          error={errors.agentId}
        />
        <SelectField
          id={`${uid}-priority`}
          name="priority"
          label="Priority"
          options={toOptions(objectivePriorityLabels, TASK_PRIORITIES)}
          defaultValue={value("priority") || "medium"}
          hint="Higher priority runs first when processing the queue."
          error={errors.priority}
        />
        <SelectField
          id={`${uid}-project`}
          name="projectId"
          label="Project"
          optional
          options={[{ value: "", label: "None" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]}
          defaultValue={projectId}
          onChange={(event) => setProjectId(event.target.value)}
          hint="The agent receives this project's details as focused context."
          error={errors.projectId}
        />
        <SelectField
          id={`${uid}-objective`}
          name="objectiveId"
          label="Objective"
          optional
          options={[{ value: "", label: "None" }, ...visibleObjectives.map((o) => ({ value: o.id, label: o.title }))]}
          defaultValue={value("objectiveId")}
          error={errors.objectiveId}
        />
      </div>
      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={buttonStyles("secondary")}>
          Cancel
        </Link>
        <SubmitButton pendingLabel="Creating…">Create task</SubmitButton>
      </div>
    </form>
  );
}
