"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { useActionFeedback } from "@/components/feedback/use-action-feedback";
import { SelectField, TextAreaField, TextField, toOptions } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { buttonStyles } from "@/components/ui/button";
import { formKey, idleState, type ActionState } from "@/lib/action-state";
import {
  AGENT_LIMITS,
  AGENT_PROVIDERS,
  AGENT_ROLES,
  agentProviderLabels,
  ROLE_DEFINITIONS,
  type AgentField,
  type AgentInput,
  type AgentRole,
} from "@/lib/domain/agents";

type ProviderOption = { id: string; configured: boolean; model: string | null };

type AgentFormProps = {
  action: (state: ActionState<AgentField>, formData: FormData) => Promise<ActionState<AgentField>>;
  initial?: Partial<AgentInput>;
  /** Server-side provider status (no secrets), to explain what each choice resolves to. */
  providers: ProviderOption[];
  defaultProvider: { label: string; model: string | null } | null;
  submitLabel: string;
  pendingLabel: string;
  cancelHref: string;
};

const roleOptions = AGENT_ROLES.map((role) => ({ value: role, label: ROLE_DEFINITIONS[role].label }));

export function AgentForm({
  action,
  initial,
  providers,
  defaultProvider,
  submitLabel,
  pendingLabel,
  cancelHref,
}: AgentFormProps) {
  const [state, formAction] = useActionState<ActionState<AgentField>, FormData>(action, idleState);
  const formRef = useRef<HTMLFormElement>(null);
  const uid = useId();
  useActionFeedback(state, formRef);

  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};
  const values = state.status === "error" ? state.values : undefined;
  const value = (field: AgentField) => values?.[field] ?? (initial?.[field] as string | null | undefined) ?? "";

  const [role, setRole] = useState<AgentRole>((value("role") as AgentRole) || "planner");
  const [provider, setProvider] = useState(value("provider") || "default");
  const definition = ROLE_DEFINITIONS[role];
  const providerStatus = providers.find((p) => p.id === provider);

  const providerHint =
    provider === "default"
      ? defaultProvider
        ? `Currently ${defaultProvider.label} · ${defaultProvider.model ?? "no model"}. Follows the server setting.`
        : "No workspace provider is configured yet; runs will fail until one is."
      : providerStatus?.configured
        ? `Configured on the server${providerStatus.model ? ` (default model ${providerStatus.model})` : ""}.`
        : "Not configured on the server — runs will fail until its key is added.";

  return (
    <form key={formKey(state)} ref={formRef} action={formAction} noValidate className="space-y-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <TextField
          id={`${uid}-name`}
          name="name"
          label="Name"
          required
          maxLength={AGENT_LIMITS.name}
          autoComplete="off"
          placeholder="e.g. Launch Planner"
          defaultValue={value("name")}
          error={errors.name}
        />
        <SelectField
          id={`${uid}-role`}
          name="role"
          label="Role"
          options={roleOptions}
          defaultValue={role}
          onChange={(event) => setRole(event.target.value as AgentRole)}
          hint={definition.produces}
          error={errors.role}
        />
      </div>
      <TextAreaField
        id={`${uid}-description`}
        name="description"
        label="Description"
        optional
        rows={2}
        className="min-h-20"
        maxLength={AGENT_LIMITS.description}
        placeholder={definition.summary}
        defaultValue={value("description")}
        error={errors.description}
      />
      <TextAreaField
        id={`${uid}-instructions`}
        name="instructions"
        label="System instructions"
        optional={role !== "custom"}
        rows={6}
        maxLength={AGENT_LIMITS.instructions}
        placeholder={definition.defaultInstructions || "Describe exactly how this agent should work and what it should produce."}
        hint={
          role === "custom"
            ? "Required for custom agents."
            : "Leave empty to use the role's default instructions (shown as the placeholder)."
        }
        defaultValue={value("instructions")}
        error={errors.instructions}
      />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SelectField
          id={`${uid}-provider`}
          name="provider"
          label="AI provider"
          options={toOptions(agentProviderLabels, AGENT_PROVIDERS)}
          defaultValue={provider}
          onChange={(event) => setProvider(event.target.value)}
          hint={providerHint}
          error={errors.provider}
        />
        <TextField
          id={`${uid}-model`}
          name="model"
          label="Model"
          optional
          maxLength={AGENT_LIMITS.model}
          autoComplete="off"
          disabled={provider === "default"}
          placeholder={provider === "default" ? "Uses the workspace model" : providerStatus?.model ?? "Model ID"}
          hint={provider === "default" ? "Pick a provider to override the model." : "Leave empty to use the provider's configured model."}
          defaultValue={value("model")}
          error={errors.model}
        />
      </div>
      <p className="rounded-xl bg-surface-tint p-3 text-xs leading-relaxed text-ink-muted ring-1 ring-inset ring-line">
        Every agent runs with the same enforced boundaries: no tools, no web access, no messages, publishing,
        payments or external accounts. It produces text for you to review, and only you can start its runs.
      </p>
      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={buttonStyles("secondary")}>
          Cancel
        </Link>
        <SubmitButton pendingLabel={pendingLabel}>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
